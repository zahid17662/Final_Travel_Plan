import type { DocOp } from "./docOps";
import {
  checklistFromBackend,
  expenseFromBackend,
  placeFromBackend,
  reservationFromBackend,
  type DayRegistry,
} from "./backendAdapter";

/**
 * Translates a message broadcast over /ws/trips/{trip_id} (see backend/app/routers/*.py's
 * collab_manager.broadcast calls) into the DocOp(s) that reproduce it locally. Every
 * connected tab -- including the one that made the REST call that triggered this broadcast --
 * receives this event, so the mapped ops must be safe to apply redundantly; they are, because
 * every DocOp sets absolute values (see docOps.ts).
 *
 * `registry` is mutated here for day_added/day_updated (so later place events for that day_id
 * resolve correctly) but that case deliberately returns no DocOp: a remote day_added must never
 * force the *local* day count down to whatever that other tab's day count was.
 */
export function backendEventToOp(event: any, registry: DayRegistry): DocOp | DocOp[] | null {
  switch (event?.type) {
    case "place_added":
    case "place_moved": {
      const p = event.place;
      const dayNumber = p.day_id ? registry.numberFor(p.day_id) : undefined;
      return { kind: "place/upsert", place: placeFromBackend(p, dayNumber) };
    }
    case "place_deleted":
      return { kind: "place/delete", id: event.place_id };
    case "places_reordered":
      return { kind: "places/reorder", ids: (event.items ?? []).map((i: any) => i.id) };
    case "route_optimized": {
      const dayNumber = registry.numberFor(event.day_id);
      const places = (event.optimized_places ?? []).map((p: any) => placeFromBackend(p, dayNumber));
      return [
        ...places.map((place: any) => ({ kind: "place/upsert" as const, place })),
        { kind: "places/reorder" as const, ids: places.map((p: any) => p.id) },
      ];
    }
    case "day_added":
    case "day_updated":
      registry.set(event.day.day_number, event.day.id);
      return null;
    case "expense_added":
    case "expense_updated":
      return { kind: "expense/upsert", expense: expenseFromBackend(event.expense) };
    case "expense_deleted":
      return { kind: "expense/delete", id: event.expense_id };
    case "reservation_added":
    case "reservation_updated":
      return { kind: "reservation/upsert", reservation: reservationFromBackend(event.reservation) };
    case "reservation_deleted":
      return { kind: "reservation/delete", id: event.reservation_id };
    case "checklist_item_added":
    case "checklist_item_updated":
      return { kind: "checklist/upsert", item: checklistFromBackend(event.item) };
    case "checklist_item_deleted":
      return { kind: "checklist/delete", id: event.item_id };
    case "trip_updated":
      return {
        kind: "trip/meta",
        title: event.trip?.title,
        budget: event.trip?.budget_target,
        currency: event.trip?.currency,
      };
    default:
      return null;
  }
}
