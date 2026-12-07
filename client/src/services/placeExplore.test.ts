import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearExploreCache, searchNearby } from "./placeExplore";
import { exploreApi } from "./api";

const poi = (id: number, name: string | undefined, key: string, value: string) => ({
  properties: { osm_type: "N", osm_id: id, name, osm_key: key, osm_value: value },
  geometry: { coordinates: [91.98, 21.44] },
});
const reply = (features: unknown[]) => ({ ok: true, json: async () => ({ features }) });

/** Answers the geocoding call with one hit (or none) and the nearby call with `pois`. */
function stubPhoton(pois: unknown[], found = true) {
  const mock = vi.fn(async (url: string) =>
    reply(url.includes("/reverse") ? pois : found ? [poi(1, "Cox's Bazar", "place", "city")] : []),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

beforeEach(() => clearExploreCache());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("searchNearby", () => {
  it("returns named, de-duplicated places near the destination without our backend", async () => {
    const backend = vi.spyOn(exploreApi, "search");
    const fetchMock = stubPhoton([
      poi(10, "Himchori Falls", "tourism", "attraction"),
      poi(11, "Himchori Falls", "tourism", "attraction"),
      poi(12, undefined, "natural", "beach"),
      poi(13, "Radio Tower", "historic", "monument"),
    ]);

    const results = await searchNearby("Trip to Cox's Bazar", "attractions");

    expect(results).toEqual([
      { id: "osm-N-10", name: "Himchori Falls", category: "Attraction", description: "Tagged as tourism=attraction on OpenStreetMap.", lat: 21.44, lng: 91.98 },
      { id: "osm-N-13", name: "Radio Tower", category: "Historic Site", description: "Tagged as historic=monument on OpenStreetMap.", lat: 21.44, lng: 91.98 },
    ]);
    expect(fetchMock.mock.calls[0][0]).toContain("q=Cox's%20Bazar");
    expect(backend).not.toHaveBeenCalled();
  });

  it("answers a repeat search from cache", async () => {
    const fetchMock = stubPhoton([poi(10, "Himchori Falls", "tourism", "attraction")]);

    await searchNearby("Cox's Bazar", "attractions");
    await searchNearby("cox's bazar", "attractions");

    expect(fetchMock).toHaveBeenCalledTimes(2); // one geocode + one nearby
  });

  it("falls back to our backend when Photon is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const item = { id: "a", name: "Fort", category: "Historic Site", description: "d", lat: 1, lng: 1 };
    vi.spyOn(exploreApi, "search").mockResolvedValue([item]);

    await expect(searchNearby("Dhaka", "attractions")).resolves.toEqual([item]);
  });

  it("returns an empty list when nothing is found and the backend is down", async () => {
    stubPhoton([], false);
    vi.spyOn(exploreApi, "search").mockRejectedValue(new Error("down"));

    await expect(searchNearby("Nowhere", "hotels")).resolves.toEqual([]);
  });

  it("rejects when both sources fail, and retries next time", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.spyOn(exploreApi, "search").mockRejectedValue(new Error("down"));
    await expect(searchNearby("Dhaka", "restaurants")).rejects.toThrow();

    stubPhoton([poi(20, "Kabab House", "amenity", "restaurant")]);
    await expect(searchNearby("Dhaka", "restaurants")).resolves.toHaveLength(1);
  });
});
