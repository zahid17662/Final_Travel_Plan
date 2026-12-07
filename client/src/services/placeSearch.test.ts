import { afterEach, describe, expect, it, vi } from "vitest";
import { searchPlaces } from "./placeSearch";
import { destinationsApi } from "./api";

const feature = (props: Record<string, unknown>) => ({ properties: { osm_type: "R", ...props } });
const photonReturns = (...features: unknown[]) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ features }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("searchPlaces", () => {
  it("maps Photon results to destinations without needing our backend", async () => {
    const backend = vi.spyOn(destinationsApi, "search");
    photonReturns(
      feature({ osm_id: 10, type: "city", name: "Cox's Bazar", state: "Chattogram Division", country: "Bangladesh" }),
      feature({ osm_id: 11, type: "country", name: "Japan", country: "Japan" }),
      feature({ osm_id: 12, type: "house", name: "Eiffel Tower", city: "Paris", country: "France" }),
    );

    await expect(searchPlaces("cox")).resolves.toEqual([
      { id: "osm-R-10", name: "Cox's Bazar", sub: "Chattogram Division, Bangladesh", type: "city" },
      { id: "osm-R-11", name: "Japan", sub: "Country", type: "country" },
      { id: "osm-R-12", name: "Eiffel Tower", sub: "Paris, France", type: "place" },
    ]);
    expect(backend).not.toHaveBeenCalled();
  });

  it("drops unnamed and duplicate entries", async () => {
    photonReturns(
      feature({ osm_id: 1, type: "city", name: "Sylhet", country: "Bangladesh" }),
      feature({ osm_id: 2, type: "city", name: "Sylhet", country: "Bangladesh" }),
      feature({ osm_id: 3, type: "street", country: "Bangladesh" }),
    );

    await expect(searchPlaces("sylhet")).resolves.toHaveLength(1);
  });

  it("falls back to our backend when Photon is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const fallback = { id: "nominatim-1", name: "Dhaka", sub: "Bangladesh", type: "city" as const, lat: 1, lng: 2 };
    vi.spyOn(destinationsApi, "search").mockResolvedValue([fallback]);

    await expect(searchPlaces("dhaka")).resolves.toEqual([fallback]);
  });

  it("returns an empty list when both sources fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    vi.spyOn(destinationsApi, "search").mockRejectedValue(new Error("down"));

    await expect(searchPlaces("dhaka")).resolves.toEqual([]);
  });
});
