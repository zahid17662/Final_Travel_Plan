import { describe, expect, it } from "vitest";
import { backendEventToOp } from "./remoteEvents";
import { DayRegistry } from "./backendAdapter";

describe("backendEventToOp", () => {
  it("maps place_added/place_moved to place/upsert, resolving day_id to a day number", () => {
    const registry = new DayRegistry([{ id: "day_1", day_number: 2 }]);
    const event = {
      type: "place_added",
      place: { id: "p1", name: "Louvre", category: "Museum", cost: 0, day_id: "day_1" },
    };
    expect(backendEventToOp(event, registry)).toEqual({
      kind: "place/upsert",
      place: expect.objectContaining({ id: "p1", name: "Louvre", day: 2 }),
    });
  });

  it("maps place_deleted to place/delete", () => {
    const event = { type: "place_deleted", place_id: "p1" };
    expect(backendEventToOp(event, new DayRegistry())).toEqual({ kind: "place/delete", id: "p1" });
  });

  it("maps places_reordered to a places/reorder op with the broadcast order", () => {
    const event = { type: "places_reordered", items: [{ id: "b" }, { id: "a" }] };
    expect(backendEventToOp(event, new DayRegistry())).toEqual({ kind: "places/reorder", ids: ["b", "a"] });
  });

  it("maps route_optimized to upserts for each place plus a matching reorder", () => {
    const registry = new DayRegistry([{ id: "day_1", day_number: 1 }]);
    const event = {
      type: "route_optimized",
      day_id: "day_1",
      optimized_places: [
        { id: "a", name: "A", category: "X", cost: 0 },
        { id: "b", name: "B", category: "X", cost: 0 },
      ],
    };
    const ops = backendEventToOp(event, registry);
    expect(ops).toEqual([
      { kind: "place/upsert", place: expect.objectContaining({ id: "a", day: 1 }) },
      { kind: "place/upsert", place: expect.objectContaining({ id: "b", day: 1 }) },
      { kind: "places/reorder", ids: ["a", "b"] },
    ]);
  });

  it("registers a new day in the registry but emits no doc op (never force-shrinks the local day count)", () => {
    const registry = new DayRegistry();
    const event = { type: "day_added", day: { id: "day_9", day_number: 9 } };
    expect(backendEventToOp(event, registry)).toBeNull();
    expect(registry.idFor(9)).toBe("day_9");
  });

  it("maps expense_added/expense_updated to expense/upsert", () => {
    const event = {
      type: "expense_updated",
      expense: { id: "e1", amount: 100, category: "Food", paid_by: "Alice", description: "Dinner", splits: [] },
    };
    expect(backendEventToOp(event, new DayRegistry())).toEqual({
      kind: "expense/upsert",
      expense: expect.objectContaining({ id: "e1", amount: 100 }),
    });
  });

  it("maps expense_deleted to expense/delete", () => {
    expect(backendEventToOp({ type: "expense_deleted", expense_id: "e1" }, new DayRegistry())).toEqual({
      kind: "expense/delete",
      id: "e1",
    });
  });

  it("maps reservation events", () => {
    const added = {
      type: "reservation_added",
      reservation: { id: "r1", type: "Flight", title: "JFK -> CDG", confirmation_no: "ABC" },
    };
    expect(backendEventToOp(added, new DayRegistry())).toEqual({
      kind: "reservation/upsert",
      reservation: expect.objectContaining({ id: "r1" }),
    });
    expect(backendEventToOp({ type: "reservation_deleted", reservation_id: "r1" }, new DayRegistry())).toEqual({
      kind: "reservation/delete",
      id: "r1",
    });
  });

  it("maps checklist_item events", () => {
    const added = { type: "checklist_item_added", item: { id: "c1", text: "Passport", group: "Documents", done: false } };
    expect(backendEventToOp(added, new DayRegistry())).toEqual({
      kind: "checklist/upsert",
      item: expect.objectContaining({ id: "c1" }),
    });
    expect(backendEventToOp({ type: "checklist_item_deleted", item_id: "c1" }, new DayRegistry())).toEqual({
      kind: "checklist/delete",
      id: "c1",
    });
  });

  it("maps trip_updated to a trip/meta op", () => {
    const event = { type: "trip_updated", trip: { title: "Paris trip", budget_target: 1500, currency: "EUR" } };
    expect(backendEventToOp(event, new DayRegistry())).toEqual({
      kind: "trip/meta",
      title: "Paris trip",
      budget: 1500,
      currency: "EUR",
    });
  });

  it("ignores presence/chat events it does not understand", () => {
    expect(backendEventToOp({ type: "user_joined" }, new DayRegistry())).toBeNull();
    expect(backendEventToOp({ type: "cursor_presence" }, new DayRegistry())).toBeNull();
    expect(backendEventToOp({}, new DayRegistry())).toBeNull();
  });
});
