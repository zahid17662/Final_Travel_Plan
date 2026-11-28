import { describe, expect, it } from "vitest";
import { applyOp, diffDoc, reconcileId, revertOp } from "./docOps";
import type { Doc, Place } from "../seed";

function makePlace(overrides: Partial<Place> & { id: string; name: string }): Place {
  return { category: "Attraction", note: "", x: 10, y: 10, ...overrides };
}

function makeDoc(overrides: Partial<Doc> = {}): Doc {
  return {
    title: "Paris",
    overview: "",
    days: 2,
    budget: 1000,
    currency: "USD",
    places: [],
    reservations: [],
    expenses: [],
    notes: [],
    checklist: [],
    attachments: [],
    ...overrides,
  };
}

describe("diffDoc", () => {
  it("emits no ops for an unchanged doc", () => {
    const doc = makeDoc({ places: [makePlace({ id: "p1", name: "Eiffel Tower" })] });
    expect(diffDoc(doc, doc)).toEqual([]);
  });

  it("emits a place/upsert when a place is added", () => {
    const prev = makeDoc();
    const added = makePlace({ id: "p1", name: "Louvre" });
    const next = makeDoc({ places: [added] });
    expect(diffDoc(prev, next)).toEqual([{ kind: "place/upsert", place: added }]);
  });

  it("emits a place/upsert when a place's content changes but not for untouched fields", () => {
    const original = makePlace({ id: "p1", name: "Louvre", note: "" });
    const prev = makeDoc({ places: [original] });
    const edited = { ...original, note: "Closed on Tuesdays" };
    const next = makeDoc({ places: [edited] });
    expect(diffDoc(prev, next)).toEqual([{ kind: "place/upsert", place: edited }]);
  });

  it("ignores x/y canvas-only coordinate changes", () => {
    const original = makePlace({ id: "p1", name: "Louvre", x: 10, y: 10 });
    const prev = makeDoc({ places: [original] });
    const next = makeDoc({ places: [{ ...original, x: 99, y: 99 }] });
    expect(diffDoc(prev, next)).toEqual([]);
  });

  it("emits a place/delete when a place is removed", () => {
    const place = makePlace({ id: "p1", name: "Louvre" });
    const prev = makeDoc({ places: [place] });
    const next = makeDoc({ places: [] });
    expect(diffDoc(prev, next)).toEqual([{ kind: "place/delete", id: "p1" }]);
  });

  it("emits a places/reorder op when only the order changes", () => {
    const a = makePlace({ id: "a", name: "A" });
    const b = makePlace({ id: "b", name: "B" });
    const prev = makeDoc({ places: [a, b] });
    const next = makeDoc({ places: [b, a] });
    expect(diffDoc(prev, next)).toEqual([{ kind: "places/reorder", ids: ["b", "a"] }]);
  });

  it("emits days/set when the day count changes", () => {
    const prev = makeDoc({ days: 2 });
    const next = makeDoc({ days: 3 });
    expect(diffDoc(prev, next)).toEqual([{ kind: "days/set", days: 3 }]);
  });

  it("emits expense/upsert and expense/delete ops", () => {
    const kept = { id: "e1", name: "Hotel", category: "Lodging", amount: 200 };
    const removed = { id: "e2", name: "Snacks", category: "Food", amount: 10 };
    const prev = makeDoc({ expenses: [kept, removed] });
    const editedKept = { ...kept, amount: 250 };
    const next = makeDoc({ expenses: [editedKept] });
    expect(diffDoc(prev, next)).toEqual([
      { kind: "expense/upsert", expense: editedKept },
      { kind: "expense/delete", id: "e2" },
    ]);
  });

  it("emits reservation/upsert and reservation/delete ops", () => {
    const kept = { id: "r1", type: "Flight", name: "JFK -> CDG", date: "", confirmation: "ABC" };
    const prev = makeDoc({ reservations: [kept] });
    const next = makeDoc({ reservations: [{ ...kept, confirmation: "XYZ" }] });
    expect(diffDoc(prev, next)).toEqual([
      { kind: "reservation/upsert", reservation: { ...kept, confirmation: "XYZ" } },
    ]);
  });

  it("emits checklist/upsert and checklist/delete ops", () => {
    const kept = { id: "c1", text: "Passport", done: false };
    const prev = makeDoc({ checklist: [kept] });
    const next = makeDoc({ checklist: [{ ...kept, done: true }] });
    expect(diffDoc(prev, next)).toEqual([{ kind: "checklist/upsert", item: { ...kept, done: true } }]);
  });

  it("emits a trip/meta op only for changed trip-level fields", () => {
    const prev = makeDoc({ title: "Paris", budget: 1000, currency: "USD" });
    const next = makeDoc({ title: "Paris trip", budget: 1500, currency: "USD" });
    expect(diffDoc(prev, next)).toEqual([{ kind: "trip/meta", title: "Paris trip", budget: 1500 }]);
  });

  it("never emits ops for notes, attachments or overview (explicitly out of sync scope)", () => {
    const prev = makeDoc({ notes: [], attachments: [], overview: "" });
    const next = makeDoc({
      notes: [{ id: "n1", text: "Remember sunscreen" }],
      attachments: ["ticket.pdf"],
      overview: "A relaxing week",
    });
    expect(diffDoc(prev, next)).toEqual([]);
  });
});

describe("applyOp", () => {
  it("is idempotent: applying the same op twice equals applying it once", () => {
    const doc = makeDoc();
    const op = { kind: "place/upsert" as const, place: makePlace({ id: "p1", name: "Louvre" }) };
    const once = applyOp(doc, op);
    const twice = applyOp(once, op);
    expect(twice).toEqual(once);
  });

  it("round-trips: applying diffDoc(prev, next) onto prev reconstructs next's synced fields", () => {
    const prev = makeDoc({
      places: [makePlace({ id: "p1", name: "Louvre" })],
      expenses: [{ id: "e1", name: "Hotel", category: "Lodging", amount: 200 }],
      budget: 1000,
    });
    const next = makeDoc({
      places: [makePlace({ id: "p2", name: "Eiffel Tower" }), makePlace({ id: "p1", name: "Louvre", note: "Go early" })],
      expenses: [{ id: "e1", name: "Hotel", category: "Lodging", amount: 250 }],
      budget: 1200,
    });

    const ops = diffDoc(prev, next);
    const replayed = ops.reduce((doc, op) => applyOp(doc, op), prev);

    expect(replayed.places).toEqual(next.places);
    expect(replayed.expenses).toEqual(next.expenses);
    expect(replayed.budget).toEqual(next.budget);
  });

  it("place/delete removes the place", () => {
    const doc = makeDoc({ places: [makePlace({ id: "p1", name: "Louvre" })] });
    const result = applyOp(doc, { kind: "place/delete", id: "p1" });
    expect(result.places).toEqual([]);
  });

  it("places/reorder puts named ids first in order, then any remaining places", () => {
    const a = makePlace({ id: "a", name: "A" });
    const b = makePlace({ id: "b", name: "B" });
    const c = makePlace({ id: "c", name: "C" });
    const doc = makeDoc({ places: [a, b, c] });
    const result = applyOp(doc, { kind: "places/reorder", ids: ["c", "a"] });
    expect(result.places.map((p) => p.id)).toEqual(["c", "a", "b"]);
  });

  it("trip/meta only updates the fields it carries", () => {
    const doc = makeDoc({ title: "Paris", budget: 1000, currency: "USD" });
    const result = applyOp(doc, { kind: "trip/meta", budget: 1500 });
    expect(result.title).toBe("Paris");
    expect(result.budget).toBe(1500);
    expect(result.currency).toBe("USD");
  });
});

describe("reconcileId", () => {
  it("replaces a temp id with the real server id everywhere it appears", () => {
    const doc = makeDoc({
      places: [makePlace({ id: "temp1", name: "Louvre" })],
      expenses: [{ id: "temp1", name: "Hotel", category: "Lodging", amount: 10 }],
    });
    const result = reconcileId(doc, "temp1", "srv1");
    expect(result.places[0].id).toBe("srv1");
    expect(result.expenses[0].id).toBe("srv1");
  });

  it("drops the temp entry instead of duplicating when the real id already exists (racing live-collab broadcast)", () => {
    const fromBroadcast = makePlace({ id: "srv1", name: "Colosseum" });
    const optimisticLocal = makePlace({ id: "temp1", name: "Colosseum" });
    const doc = makeDoc({ places: [optimisticLocal, fromBroadcast] });
    const result = reconcileId(doc, "temp1", "srv1");
    expect(result.places).toEqual([fromBroadcast]);
  });
});

describe("revertOp", () => {
  it("reverts a place/upsert on an existing place back to its prior state", () => {
    const before = makePlace({ id: "p1", name: "Louvre", note: "" });
    const prevDoc = makeDoc({ places: [before] });
    const op = { kind: "place/upsert" as const, place: { ...before, note: "edited" } };
    expect(revertOp(op, prevDoc)).toEqual({ kind: "place/upsert", place: before });
  });

  it("reverts a place/upsert that added a brand-new place by deleting it", () => {
    const prevDoc = makeDoc({ places: [] });
    const op = { kind: "place/upsert" as const, place: makePlace({ id: "p1", name: "Louvre" }) };
    expect(revertOp(op, prevDoc)).toEqual({ kind: "place/delete", id: "p1" });
  });

  it("reverts a place/delete by restoring the place from prevDoc", () => {
    const before = makePlace({ id: "p1", name: "Louvre" });
    const prevDoc = makeDoc({ places: [before] });
    expect(revertOp({ kind: "place/delete", id: "p1" }, prevDoc)).toEqual({ kind: "place/upsert", place: before });
  });

  it("returns null for ops it deliberately does not auto-revert", () => {
    const prevDoc = makeDoc();
    expect(revertOp({ kind: "days/set", days: 3 }, prevDoc)).toBeNull();
    expect(revertOp({ kind: "trip/meta", budget: 10 }, prevDoc)).toBeNull();
    expect(revertOp({ kind: "places/reorder", ids: [] }, prevDoc)).toBeNull();
  });
});
