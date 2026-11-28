import { describe, expect, it, vi } from "vitest";
import {
  DayRegistry,
  checklistFromBackend,
  checklistToBackendCreate,
  expenseFromBackend,
  expenseToBackendCreate,
  placeFromBackend,
  placeToBackendCreate,
  reservationFromBackend,
  reservationToBackendCreate,
} from "./backendAdapter";

vi.mock("../../../services/api", () => ({
  daysApi: { create: vi.fn() },
}));

describe("place adapter", () => {
  it("maps a frontend Place to a backend create payload, resolving day_id from a number", () => {
    const place = {
      id: "local1", name: "Louvre", category: "Museum", note: "Closed Tuesdays",
      x: 10, y: 10, lat: 48.86, lng: 2.33, time: "10:00", cost: 20,
    };
    expect(placeToBackendCreate(place, "day_abc")).toEqual({
      name: "Louvre",
      category: "Museum",
      day_id: "day_abc",
      note: "Closed Tuesdays",
      time: "10:00",
      cost: 20,
      lat: 48.86,
      lng: 2.33,
    });
  });

  it("maps a backend place response back to a frontend Place, preserving local-only x/y", () => {
    const resp = {
      id: "srv1", trip_id: "t1", day_id: "day_abc", place_id: "p1", name: "Louvre",
      category: "Museum", position: 1, note: "Go early", time: "10:00", cost: 20, lat: 48.86, lng: 2.33,
    };
    const result = placeFromBackend(resp, 2, { x: 42, y: 7 });
    expect(result).toMatchObject({
      id: "srv1", name: "Louvre", category: "Museum", note: "Go early",
      day: 2, time: "10:00", cost: 20, lat: 48.86, lng: 2.33, x: 42, y: 7,
    });
  });
});

describe("expense adapter", () => {
  it("maps a frontend Expense with an equal split to backend shares", () => {
    const expense = {
      id: "local1", name: "Hotel", category: "Lodging", amount: 300, paidBy: "Alice",
      split: ["Alice", "Bob", "Cara"],
    };
    expect(expenseToBackendCreate(expense)).toEqual({
      amount: 300,
      category: "Lodging",
      paid_by: "Alice",
      description: "Hotel",
      splits: [
        { user_id: "Alice", share: 100 },
        { user_id: "Bob", share: 100 },
        { user_id: "Cara", share: 100 },
      ],
    });
  });

  it("omits splits when the expense has none", () => {
    const expense = { id: "local1", name: "Snacks", category: "Food", amount: 10 };
    expect(expenseToBackendCreate(expense).splits).toBeUndefined();
  });

  it("maps a backend expense response back to a frontend Expense", () => {
    const resp = {
      id: "srv1", trip_id: "t1", amount: 300, category: "Lodging", paid_by: "Alice",
      description: "Hotel", date: null, splits: [{ user_id: "Alice", share: 150 }, { user_id: "Bob", share: 150 }],
    };
    expect(expenseFromBackend(resp)).toEqual({
      id: "srv1", name: "Hotel", category: "Lodging", amount: 300, paidBy: "Alice",
      split: ["Alice", "Bob"],
    });
  });
});

describe("reservation adapter", () => {
  it("maps a frontend Reservation to a backend create payload", () => {
    const reservation = {
      id: "local1", type: "Flight", name: "JFK -> CDG", date: "", confirmation: "ABC123", notes: "Window seat",
    };
    expect(reservationToBackendCreate(reservation)).toEqual({
      type: "Flight",
      title: "JFK -> CDG",
      confirmation_no: "ABC123",
      starts_at: undefined,
      notes: "Window seat",
    });
  });

  it("maps a backend reservation response back to a frontend Reservation", () => {
    const resp = {
      id: "srv1", trip_id: "t1", type: "Flight", title: "JFK -> CDG", confirmation_no: "ABC123",
      starts_at: "2026-11-02T18:40", file_url: null, cost: 0, notes: null,
    };
    expect(reservationFromBackend(resp)).toEqual({
      id: "srv1", type: "Flight", name: "JFK -> CDG", date: "2026-11-02T18:40", confirmation: "ABC123",
    });
  });
});

describe("checklist adapter", () => {
  it("maps a frontend CheckItem to a backend create payload", () => {
    const item = { id: "local1", text: "Passport", done: false, group: "Documents" };
    expect(checklistToBackendCreate(item)).toEqual({ text: "Passport", group: "Documents", done: false });
  });

  it("maps a backend checklist response back to a frontend CheckItem", () => {
    const resp = { id: "srv1", trip_id: "t1", text: "Passport", group: "Documents", done: true, assigned_to: null };
    expect(checklistFromBackend(resp)).toEqual({ id: "srv1", text: "Passport", done: true, group: "Documents" });
  });
});

describe("DayRegistry", () => {
  it("bootstraps from an existing list of backend days", () => {
    const registry = new DayRegistry([{ id: "d1", day_number: 1 }, { id: "d2", day_number: 2 }]);
    expect(registry.idFor(1)).toBe("d1");
    expect(registry.numberFor("d2")).toBe(2);
    expect(registry.idFor(3)).toBeUndefined();
  });

  it("ensureId returns a cached id without calling the API", async () => {
    const { daysApi } = await import("../../../services/api");
    const registry = new DayRegistry([{ id: "d1", day_number: 1 }]);
    const id = await registry.ensureId("trip1", 1);
    expect(id).toBe("d1");
    expect(daysApi.create).not.toHaveBeenCalled();
  });

  it("ensureId creates a new day via the API and caches it both ways", async () => {
    const { daysApi } = await import("../../../services/api");
    vi.mocked(daysApi.create).mockResolvedValueOnce({ id: "d9", trip_id: "trip1", day_number: 9 });

    const registry = new DayRegistry([]);
    const id = await registry.ensureId("trip1", 9);

    expect(id).toBe("d9");
    expect(daysApi.create).toHaveBeenCalledWith("trip1", { day_number: 9 });
    expect(registry.idFor(9)).toBe("d9");
    expect(registry.numberFor("d9")).toBe(9);
  });
});
