import { describe, expect, it, vi } from "vitest";
import { persistOp } from "./persistOps";
import { DayRegistry } from "./backendAdapter";
import type { Doc } from "../seed";

vi.mock("../../../services/api", () => ({
  placesApi: { add: vi.fn(), update: vi.fn(), delete: vi.fn(), reorder: vi.fn() },
  expensesApi: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  reservationsApi: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  checklistsApi: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  tripsApi: { update: vi.fn() },
}));

function emptyDoc(overrides: Partial<Doc> = {}): Doc {
  return {
    title: "Paris", overview: "", days: 2, budget: 1000, currency: "USD",
    places: [], reservations: [], expenses: [], notes: [], checklist: [], attachments: [],
    ...overrides,
  };
}

describe("persistOp: places", () => {
  it("creates a new place and reports an id reconciliation when the server assigns a different id", async () => {
    const { placesApi } = await import("../../../services/api");
    vi.mocked(placesApi.add).mockResolvedValueOnce({ id: "srv1" });
    const registry = new DayRegistry();
    const known = new Set<string>();
    const place = { id: "local1", name: "Louvre", category: "Museum", note: "", x: 0, y: 0 };

    const result = await persistOp("trip1", { kind: "place/upsert", place }, emptyDoc(), registry, known);

    expect(placesApi.add).toHaveBeenCalledWith("trip1", expect.objectContaining({ name: "Louvre", day_id: null }));
    expect(result).toEqual({ ok: true, idChange: { from: "local1", to: "srv1" } });
    expect(known.has("srv1")).toBe(true);
  });

  it("updates an already-known place instead of creating it again", async () => {
    const { placesApi } = await import("../../../services/api");
    const registry = new DayRegistry();
    const known = new Set(["srv1"]);
    const place = { id: "srv1", name: "Louvre", category: "Museum", note: "Go early", x: 0, y: 0 };

    const result = await persistOp("trip1", { kind: "place/upsert", place }, emptyDoc(), registry, known);

    expect(placesApi.update).toHaveBeenCalledWith("trip1", "srv1", expect.objectContaining({ note: "Go early" }));
    expect(placesApi.add).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: true });
  });

  it("resolves a day number to a backend day_id through the registry before creating", async () => {
    const { placesApi } = await import("../../../services/api");
    vi.mocked(placesApi.add).mockResolvedValueOnce({ id: "local1" });
    const registry = new DayRegistry([{ id: "day_9", day_number: 2 }]);
    const place = { id: "local1", name: "Eiffel Tower", category: "Landmark", note: "", x: 0, y: 0, day: 2 };

    await persistOp("trip1", { kind: "place/upsert", place }, emptyDoc(), registry, new Set());

    expect(placesApi.add).toHaveBeenCalledWith("trip1", expect.objectContaining({ day_id: "day_9" }));
  });

  it("skips deleting a place that was never persisted (still a local temp id)", async () => {
    const { placesApi } = await import("../../../services/api");
    const result = await persistOp("trip1", { kind: "place/delete", id: "local1" }, emptyDoc(), new DayRegistry(), new Set());
    expect(placesApi.delete).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: true });
  });

  it("deletes a known place and removes it from the known-ids set", async () => {
    const { placesApi } = await import("../../../services/api");
    const known = new Set(["srv1"]);
    const result = await persistOp("trip1", { kind: "place/delete", id: "srv1" }, emptyDoc(), new DayRegistry(), known);
    expect(placesApi.delete).toHaveBeenCalledWith("trip1", "srv1");
    expect(known.has("srv1")).toBe(false);
    expect(result).toEqual({ ok: true });
  });

  it("reorders only the already-known places, in the given order, with 1-based positions", async () => {
    const { placesApi } = await import("../../../services/api");
    const doc = emptyDoc({
      places: [
        { id: "a", name: "A", category: "X", note: "", x: 0, y: 0 },
        { id: "b", name: "B", category: "X", note: "", x: 0, y: 0 },
      ],
    });
    const known = new Set(["a", "b"]);

    await persistOp("trip1", { kind: "places/reorder", ids: ["b", "a"] }, doc, new DayRegistry(), known);

    expect(placesApi.reorder).toHaveBeenCalledWith("trip1", [
      { id: "b", position: 1, day_id: null },
      { id: "a", position: 2, day_id: null },
    ]);
  });

  it("reports a failed API call instead of throwing", async () => {
    const { placesApi } = await import("../../../services/api");
    vi.mocked(placesApi.add).mockRejectedValueOnce(new Error("network down"));
    const place = { id: "local1", name: "Louvre", category: "Museum", note: "", x: 0, y: 0 };
    const result = await persistOp("trip1", { kind: "place/upsert", place }, emptyDoc(), new DayRegistry(), new Set());
    expect(result).toEqual({ ok: false, error: "network down" });
  });
});

describe("persistOp: trip meta", () => {
  it("maps budget to budget_target and sends only the provided fields", async () => {
    const { tripsApi } = await import("../../../services/api");
    const result = await persistOp(
      "trip1",
      { kind: "trip/meta", budget: 1500 },
      emptyDoc(),
      new DayRegistry(),
      new Set(),
    );
    expect(tripsApi.update).toHaveBeenCalledWith("trip1", { budget_target: 1500 });
    expect(result).toEqual({ ok: true });
  });
});

describe("persistOp: days", () => {
  it("ensures a backend Day row exists for every day number up to the new count", async () => {
    const registry = new DayRegistry();
    vi.spyOn(registry, "ensureId").mockResolvedValue("ignored");

    await persistOp("trip1", { kind: "days/set", days: 3 }, emptyDoc(), registry, new Set());

    expect(registry.ensureId).toHaveBeenCalledTimes(3);
    expect(registry.ensureId).toHaveBeenNthCalledWith(1, "trip1", 1);
    expect(registry.ensureId).toHaveBeenNthCalledWith(3, "trip1", 3);
  });
});
