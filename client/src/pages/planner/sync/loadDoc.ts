import {
  checklistsApi,
  daysApi,
  expensesApi,
  placesApi,
  reservationsApi,
  tripsApi,
} from "../../../services/api";
import type { Doc } from "../seed";
import {
  DayRegistry,
  checklistFromBackend,
  expenseFromBackend,
  placeFromBackend,
  reservationFromBackend,
} from "./backendAdapter";

export type HydratedDoc = {
  doc: Doc;
  registry: DayRegistry;
  knownIds: Set<string>;
};

/**
 * Fetches this trip's real itinerary/budget/reservations/checklist from the backend and
 * merges it into `base` (today's localStorage/seed doc), which supplies the fields the
 * backend has no table for: notes, attachments, overview (see docOps.ts for why those stay
 * local-only). Returns null -- rather than throwing -- when the trip has no backend presence
 * yet or the backend is unreachable, so the caller can keep using `base` untouched exactly as
 * before this feature existed.
 */
export async function loadDocFromBackend(tripId: string, base: Doc): Promise<HydratedDoc | null> {
  try {
    const [trip, days, places, expenses, reservations, checklist] = await Promise.all([
      tripsApi.getById(tripId),
      daysApi.getAll(tripId),
      placesApi.getAll(tripId),
      expensesApi.getAll(tripId),
      reservationsApi.getAll(tripId),
      checklistsApi.getAll(tripId),
    ]);

    const registry = new DayRegistry(days);
    const knownIds = new Set<string>();

    const mappedPlaces = places.map((p: any) => {
      knownIds.add(p.id);
      const dayNumber = p.day_id ? registry.numberFor(p.day_id) : undefined;
      return placeFromBackend(p, dayNumber);
    });
    const mappedExpenses = expenses.map((e: any) => {
      knownIds.add(e.id);
      return expenseFromBackend(e);
    });
    const mappedReservations = reservations.map((r: any) => {
      knownIds.add(r.id);
      return reservationFromBackend(r);
    });
    const mappedChecklist = checklist.map((c: any) => {
      knownIds.add(c.id);
      return checklistFromBackend(c);
    });

    // Once the backend has any Day rows, they are authoritative for the day count; only a
    // trip with no Day rows yet (brand new, nothing assigned) falls back to the local count.
    const dayNumbers = days.map((d: any) => d.day_number as number);
    const daysCount = dayNumbers.length > 0 ? Math.max(...dayNumbers) : base.days;

    return {
      doc: {
        ...base,
        title: trip.title,
        budget: trip.budget_target,
        currency: trip.currency,
        days: daysCount,
        places: mappedPlaces,
        expenses: mappedExpenses,
        reservations: mappedReservations,
        checklist: mappedChecklist,
      },
      registry,
      knownIds,
    };
  } catch {
    return null;
  }
}
