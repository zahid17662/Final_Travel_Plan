import { describe, expect, it, vi } from "vitest";
import { loadDocFromBackend } from "./loadDoc";
import type { Doc } from "../seed";

vi.mock("../../../services/api", () => ({
  tripsApi: { getById: vi.fn() },
  daysApi: { getAll: vi.fn() },
  placesApi: { getAll: vi.fn() },
  expensesApi: { getAll: vi.fn() },
  reservationsApi: { getAll: vi.fn() },
  checklistsApi: { getAll: vi.fn() },
}));

function baseDoc(): Doc {
  return {
    title: "Local title", overview: "Local overview", days: 4, budget: 0, currency: "USD",
    places: [], reservations: [], expenses: [], notes: [{ id: "n1", text: "keep me" }],
    checklist: [], attachments: ["keep.pdf"],
  };
}

describe("loadDocFromBackend", () => {
  it("returns null (caller keeps the local doc) when any fetch fails", async () => {
    const api = await import("../../../services/api");
    vi.mocked(api.tripsApi.getById).mockRejectedValueOnce(new Error("offline"));
    expect(await loadDocFromBackend("trip1", baseDoc())).toBeNull();
  });

  it("merges backend data into the doc, preserving locally-only fields (notes, attachments, overview)", async () => {
    const api = await import("../../../services/api");
    vi.mocked(api.tripsApi.getById).mockResolvedValueOnce({ title: "Server title", budget_target: 1500, currency: "EUR" });
    vi.mocked(api.daysApi.getAll).mockResolvedValueOnce([{ id: "day_1", day_number: 1 }, { id: "day_2", day_number: 2 }]);
    vi.mocked(api.placesApi.getAll).mockResolvedValueOnce([
      { id: "pl1", name: "Louvre", category: "Museum", note: "", cost: 0, day_id: "day_1", lat: 48.86, lng: 2.33 },
      { id: "pl2", name: "Unsorted", category: "Other", note: "", cost: 0, day_id: null },
    ]);
    vi.mocked(api.expensesApi.getAll).mockResolvedValueOnce([
      { id: "e1", amount: 200, category: "Lodging", paid_by: "Alice", description: "Hotel", splits: [] },
    ]);
    vi.mocked(api.reservationsApi.getAll).mockResolvedValueOnce([
      { id: "r1", type: "Flight", title: "JFK -> CDG", confirmation_no: "ABC", starts_at: null },
    ]);
    vi.mocked(api.checklistsApi.getAll).mockResolvedValueOnce([
      { id: "c1", text: "Passport", group: "Documents", done: false },
    ]);

    const result = await loadDocFromBackend("trip1", baseDoc());

    expect(result).not.toBeNull();
    expect(result!.doc.title).toBe("Server title");
    expect(result!.doc.budget).toBe(1500);
    expect(result!.doc.currency).toBe("EUR");
    expect(result!.doc.days).toBe(2);
    expect(result!.doc.places).toHaveLength(2);
    expect(result!.doc.places[0]).toMatchObject({ id: "pl1", name: "Louvre", day: 1 });
    expect(result!.doc.places[1]).toMatchObject({ id: "pl2", day: undefined });
    expect(result!.doc.expenses[0]).toMatchObject({ id: "e1", name: "Hotel", amount: 200 });
    expect(result!.doc.reservations[0]).toMatchObject({ id: "r1", confirmation: "ABC" });
    expect(result!.doc.checklist[0]).toMatchObject({ id: "c1", text: "Passport" });
    // locally-only fields pass through untouched
    expect(result!.doc.notes).toEqual(baseDoc().notes);
    expect(result!.doc.attachments).toEqual(baseDoc().attachments);
    expect(result!.doc.overview).toBe("Local overview");

    expect(result!.registry.idFor(1)).toBe("day_1");
    expect([...result!.knownIds].sort()).toEqual(["c1", "e1", "pl1", "pl2", "r1"]);
  });
});
