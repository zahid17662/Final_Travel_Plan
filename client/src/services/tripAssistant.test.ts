import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildBasicGuide } from "./tripAssistant";
import { searchNearby } from "./placeExplore";

vi.mock("./placeExplore", () => ({ searchNearby: vi.fn() }));

const spot = (name: string, category = "Attraction") => ({
  id: name,
  name,
  category,
  description: `${name} on the map.`,
  lat: 21.4,
  lng: 91.9,
});
const SPOTS = ["A", "B", "C", "D", "E", "F", "G"].map((n) => spot(n));

beforeEach(() => {
  vi.mocked(searchNearby).mockReset();
  vi.mocked(searchNearby).mockResolvedValue(SPOTS);
});

describe("buildBasicGuide", () => {
  it("splits sights over the number of days asked for", async () => {
    const guide = await buildBasicGuide("Plan 2-day itinerary for Cox's Bazar", "Cox's Bazar");

    expect(searchNearby).toHaveBeenCalledWith("Cox's Bazar", "attractions");
    expect(guide.message).toContain("Day 1: A, B, C");
    expect(guide.message).toContain("Day 2: D, E, F");
    expect(guide.message).not.toContain("Day 3");
    expect(guide.suggestions).toHaveLength(6);
  });

  it("suggests places to eat for a food question, with real coordinates and no invented rating", async () => {
    vi.mocked(searchNearby).mockResolvedValue([spot("Shad", "Restaurant")]);

    const guide = await buildBasicGuide("Best food & dining spots", "Cox's Bazar");

    expect(searchNearby).toHaveBeenCalledWith("Cox's Bazar", "restaurants");
    expect(guide.suggestions).toEqual([{ name: "Shad", category: "Restaurant", note: "Shad on the map.", lat: 21.4, lng: 91.9 }]);
  });

  it("leaves out places already in the trip", async () => {
    const guide = await buildBasicGuide("Top sights", "Cox's Bazar", [{ name: "a" }]);

    expect(guide.suggestions.map((s) => s.name)).not.toContain("A");
  });

  it("answers a packing question without searching for places", async () => {
    const guide = await buildBasicGuide("Packing checklist for Cox's Bazar", "Cox's Bazar");

    expect(searchNearby).not.toHaveBeenCalled();
    expect(guide.message).toContain("Passport");
    expect(guide.suggestions).toEqual([]);
  });

  it("says so when no places are found", async () => {
    vi.mocked(searchNearby).mockResolvedValue([]);

    const guide = await buildBasicGuide("Plan 3-day itinerary", "Nowhere");

    expect(guide.message).toContain("couldn't find");
    expect(guide.suggestions).toEqual([]);
  });
});
