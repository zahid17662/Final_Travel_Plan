import type { Trip } from "../../data";

export type Place = { id: string; name: string; category: string; note: string; x: number; y: number; lat?: number; lng?: number; rating?: number; day?: number; time?: string; cost?: number; photo?: string };
export type Reservation = { id: string; type: string; name: string; date: string; confirmation: string; start?: string; end?: string; files?: string[]; notes?: string };
export type Expense = { id: string; name: string; category: string; amount: number; currency?: string; paidBy?: string; split?: string[] };
export type Note = { id: string; text: string };
export type CheckItem = { id: string; text: string; done: boolean; group?: string };
export type Doc = {
  title: string; overview: string; days: number; budget: number;
  places: Place[]; reservations: Reservation[]; expenses: Expense[]; notes: Note[]; checklist: CheckItem[]; attachments: string[]; currency?: string; richNotes?: string;
};

export const uid = () => Math.random().toString(36).slice(2, 10);
export const hashPos = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { x: 16 + (h % 68), y: 18 + ((h >> 8) % 62) };
};

const p = (name: string, category: string, x: number, y: number, rating: number, note = "", day?: number, lat?: number, lng?: number): Place => ({ id: uid(), name, category, note, x, y, rating, day, lat, lng });

const presets: Record<string, () => Place[]> = {
  "cox's bazar": () => [
    p("Kolatoli Beach", "Beach", 35, 60, 4.8, "World's longest natural sea beach.", 1, 21.4162, 91.9840),
    p("Himchori Waterfall & National Park", "Nature", 45, 75, 4.6, "Beautiful hills and sea views.", 1, 21.3542, 92.0125),
    p("Inani Beach", "Beach", 25, 85, 4.9, "Famous coral stone beach.", 2, 21.1856, 92.0503),
    p("Marine Drive Road", "Road trip", 50, 70, 4.7, "Breathtaking drive along the Bay of Bengal.", 2, 21.3000, 92.0200),
    p("Radiant Fish World", "Aquarium", 40, 50, 4.4, "Large marine aquarium.", undefined, 21.4350, 91.9750),
    p("Laboni Beach Night Market", "Food", 38, 55, 4.5, "Fresh seafood & local souvenirs.", undefined, 21.4310, 91.9710),
  ],
  "coxs bazar": () => [
    p("Kolatoli Beach", "Beach", 35, 60, 4.8, "World's longest natural sea beach.", 1, 21.4162, 91.9840),
    p("Himchori Waterfall & National Park", "Nature", 45, 75, 4.6, "Beautiful hills and sea views.", 1, 21.3542, 92.0125),
    p("Inani Beach", "Beach", 25, 85, 4.9, "Famous coral stone beach.", 2, 21.1856, 92.0503),
    p("Marine Drive Road", "Road trip", 50, 70, 4.7, "Breathtaking drive along the Bay of Bengal.", 2, 21.3000, 92.0200),
    p("Radiant Fish World", "Aquarium", 40, 50, 4.4, "Large marine aquarium.", undefined, 21.4350, 91.9750),
    p("Laboni Beach Night Market", "Food", 38, 55, 4.5, "Fresh seafood & local souvenirs.", undefined, 21.4310, 91.9710),
  ],
  paris: () => [
    p("Eiffel Tower", "Landmark", 34, 58, 4.7, "Book summit tickets ahead.", 1, 48.8584, 2.2945),
    p("Louvre Museum", "Museum", 58, 40, 4.8, "Closed on Tuesdays.", 1, 48.8606, 2.3376),
    p("Montmartre", "Neighborhood", 66, 18, 4.6, "", 2, 48.8867, 2.3431),
    p("Seine River cruise", "Activity", 46, 52, 4.5, "Golden hour departure.", 2, 48.8590, 2.2980),
    p("Musée d'Orsay", "Museum", 50, 56, 4.7, "", undefined, 48.8599, 2.3266),
    p("Café de Flore", "Café", 52, 64, 4.3, "", undefined, 48.8542, 2.3325),
  ],
  london: () => [
    p("Tower Bridge", "Landmark", 72, 52, 4.7, "", 1, 51.5055, -0.0754),
    p("British Museum", "Museum", 42, 28, 4.8, "Free entry.", 1, 51.5194, -0.1270),
    p("Borough Market", "Food", 62, 58, 4.6, "Go hungry.", 2, 51.5055, -0.0910),
    p("Big Ben", "Landmark", 38, 62, 4.7, "", undefined, 51.5007, -0.1246),
  ],
  kyoto: () => [
    p("Fushimi Inari Shrine", "Shrine", 66, 74, 4.8, "Go at sunrise.", 1, 34.9671, 135.7727),
    p("Kinkaku-ji", "Temple", 24, 22, 4.6, "", 2, 35.0394, 135.7292),
    p("Arashiyama Bamboo Grove", "Nature", 12, 44, 4.5, "", 2, 35.0170, 135.6713),
    p("Nishiki Market", "Food", 52, 46, 4.5, "", undefined, 35.0050, 135.7649),
    p("Gion district", "Neighborhood", 62, 40, 4.6, "", undefined, 35.0037, 135.7772),
  ],
  lisbon: () => [
    p("Alfama", "Neighborhood", 60, 44, 4.6, "", 1, 38.7118, -9.1296),
    p("Belém Tower", "Landmark", 16, 66, 4.5, "", 2, 38.6916, -9.2160),
    p("LX Factory", "Shopping", 26, 56, 4.4, "", undefined, 38.7037, -9.1783),
  ],
};

const reservationSeed = (t: Trip): Reservation[] =>
  t.status === "draft" ? [] : [
    { id: uid(), type: "Flight", name: "JFK → " + (t.destination.split(",")[0]), date: "Day before departure, 18:40", confirmation: "K8D2LQ" },
    { id: uid(), type: "Hotel", name: `Stay in ${t.destination.split(",")[0]}`, date: t.dates, confirmation: "HX-44921" },
  ];

export function seedDoc(t: Trip): Doc {
  const city = t.destination.split(",")[0].trim().toLowerCase();
  const places = t.status === "draft" ? [] : (presets[city]?.() ?? [p("Old town walk", "Neighborhood", 40, 40, 4.5), p("Central market", "Food", 60, 55, 4.4), p("Best viewpoint", "Viewpoint", 30, 65, 4.6)]);
  return {
    title: t.title, overview: "", days: 4, budget: t.status === "draft" ? 0 : 1800, places, reservations: reservationSeed(t), attachments: [],
    expenses: t.status === "draft" ? [] : [{ id: uid(), name: "Flights", category: "Transport", amount: 640 }, { id: uid(), name: "Hotel deposit", category: "Lodging", amount: 280 }],
    notes: [],
    checklist: ([["Passport and visas", "Documents", 1], ["Travel insurance", "Documents"], ["Printed bookings", "Documents"], ["Chargers and adapters", "Packing"], ["Toiletries", "Packing"], ["Weather-appropriate clothes", "Packing"], ["Comfortable walking shoes", "Packing"], ["Notify your bank", "Before leaving"], ["Download offline maps", "Before leaving"], ["Set an out-of-office reply", "Before leaving"]] as [string, string, number?][])
      .map(([text, group, d]) => ({ id: uid(), text, group, done: !!d && t.status !== "draft" })),
  };
}

export const nearbyIdeas = ["Local café", "Riverside walk", "Street market", "Rooftop bar"];
export const categories = ["Transport", "Lodging", "Food", "Activities", "Shopping", "Other"];
