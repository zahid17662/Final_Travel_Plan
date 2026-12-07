// Stand-in for the AI Assistant when the AI server can't be reached: a plain guide assembled
// from real OpenStreetMap places. It is not AI, so the modal labels it as a basic guide.
import type { AiAssistResponse, AiSuggestion } from "./api";
import { searchNearby, type NearbyCategory } from "./placeExplore";

const PER_DAY = 3;
const MAX_DAYS = 5;
const MAX_LIST = 6;

const PACKING = /pack|checklist|প্যাক/i;
const FOOD = /food|dining|restaurant|\beat\b|cafe|খাবার|খাওয়া|রেস্টুরেন্ট/i;
const HOTELS = /hotel|\bstay\b|accommodation|হোটেল|থাকা/i;
const ITINERARY = /itinerary|\bdays?\b|\bplan\b|দিন|প্ল্যান/i;

const PACKING_LIST = [
  "Passport or national ID, tickets and booking confirmations",
  "Phone, charger and power bank",
  "Cash, plus a bank card",
  "Medicines you take, and a small first-aid kit",
  "Comfortable walking shoes and light layers",
  "Sunscreen, sunglasses and a water bottle",
  "Umbrella or light rain jacket",
  "Swimwear and sandals if you'll be near water",
];

export async function buildBasicGuide(
  prompt: string,
  destination: string,
  existingPlaces: { name: string }[] = [],
): Promise<AiAssistResponse> {
  const city = destination.split(",")[0].trim() || "your destination";

  if (PACKING.test(prompt)) {
    return {
      message: `General packing checklist for ${city}:\n${PACKING_LIST.map((item) => `• ${item}`).join("\n")}`,
      suggestions: [],
    };
  }

  const category: NearbyCategory = FOOD.test(prompt) ? "restaurants" : HOTELS.test(prompt) ? "hotels" : "attractions";
  const isPlan = category === "attractions" && ITINERARY.test(prompt);
  const days = Math.min(Math.max(Number(prompt.match(/(\d+)\s*-?\s*(?:days?|দিন)/i)?.[1] ?? 3), 1), MAX_DAYS);

  const taken = new Set(existingPlaces.map((p) => p.name.toLowerCase()));
  const found: AiSuggestion[] = (await searchNearby(destination, category))
    .filter((p) => !taken.has(p.name.toLowerCase()))
    .slice(0, isPlan ? days * PER_DAY : MAX_LIST)
    .map((p) => ({ name: p.name, category: p.category, note: p.description, lat: p.lat, lng: p.lng }));

  if (!found.length) {
    return { message: `I couldn't find new places on the map for ${city}. Try another destination or question.`, suggestions: [] };
  }

  if (isPlan) {
    const lines: string[] = [];
    for (let i = 0; i * PER_DAY < found.length; i++) {
      lines.push(`Day ${i + 1}: ${found.slice(i * PER_DAY, (i + 1) * PER_DAY).map((p) => p.name).join(", ")}`);
    }
    return { message: `A starting plan for ${city}:\n${lines.join("\n")}`, suggestions: found };
  }

  const what = { attractions: "sights", restaurants: "places to eat", hotels: "places to stay" }[category];
  return { message: `Here are ${what} found on the map around ${city}.`, suggestions: found };
}
