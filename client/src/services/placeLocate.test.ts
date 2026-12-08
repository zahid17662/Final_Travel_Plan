import { afterEach, describe, expect, it, vi } from "vitest";
import { clearPinCache, locatePins } from "./placeLocate";

const SYLHET: [number, number] = [24.89, 91.87];
const PARIS: [number, number] = [48.85, 2.35];

const hit = ([lat, lng]: [number, number]) => ({ geometry: { coordinates: [lng, lat] } });

/** Answers each query by its `q` text; unknown queries find nothing. */
function stubPhoton(answers: Record<string, [number, number]>) {
  const mock = vi.fn(async (url: string) => {
    const point = answers[new URL(url).searchParams.get("q") ?? ""];
    return { ok: true, json: async () => ({ features: point ? [hit(point)] : [] }) };
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

const km = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 111;

describe("locatePins", () => {
  afterEach(() => {
    clearPinCache();
    vi.unstubAllGlobals();
  });

  it("puts places without coordinates at the destination, not in Paris", async () => {
    stubPhoton({ Sylhet: SYLHET });

    const { center, positions } = await locatePins([{ id: "a", name: "Old town walk" }], "Sylhet");

    expect(center).toEqual(SYLHET);
    expect(km(positions.a, SYLHET)).toBeLessThan(5);
  });

  it("uses the real spot when the place is found near the destination", async () => {
    stubPhoton({ Sylhet: SYLHET, "Ratargul Forest": [25.0, 91.95] });

    const { positions } = await locatePins([{ id: "a", name: "Ratargul Forest" }], "Sylhet");

    expect(positions.a).toEqual([25.0, 91.95]);
  });

  it("ignores a same-named match on the other side of the world", async () => {
    stubPhoton({ Sylhet: SYLHET, "Central market": PARIS });

    const { positions } = await locatePins([{ id: "a", name: "Central market" }], "Sylhet");

    expect(km(positions.a, SYLHET)).toBeLessThan(5);
  });

  it("keeps coordinates a place already has", async () => {
    const fetchMock = stubPhoton({ Sylhet: SYLHET });

    const { positions } = await locatePins([{ id: "a", name: "Eiffel Tower", lat: PARIS[0], lng: PARIS[1] }], "Sylhet");

    expect(positions.a).toEqual(PARIS);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it("invents no position when the destination cannot be found", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));

    const { center, positions } = await locatePins([{ id: "a", name: "Old town walk" }], "Nowhereville");

    expect(center).toBeNull();
    expect(positions).toEqual({});
  });
});
