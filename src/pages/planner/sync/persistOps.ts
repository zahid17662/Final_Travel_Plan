import {
  checklistsApi,
  expensesApi,
  placesApi,
  reservationsApi,
  tripsApi,
} from "../../../services/api";
import type { Doc } from "../seed";
import type { DocOp } from "./docOps";
import {
  checklistToBackendCreate,
  expenseToBackendCreate,
  placeToBackendCreate,
  reservationToBackendCreate,
  type DayRegistry,
} from "./backendAdapter";

export type PersistOutcome =
  | { ok: true; idChange?: { from: string; to: string } }
  | { ok: false; error: string };

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Could not save this change.";
}

/**
 * Persists one DocOp to the backend. `knownServerIds` is the set of entity ids (places,
 * expenses, reservations, checklist items) that already exist server-side -- this function
 * mutates it (adding on create, removing on delete) so the caller's next persistOp call sees
 * an up-to-date picture without having to re-derive it. `doc` is the Doc the op was diffed
 * *into* (i.e. the state right after this op logically applies), used only by
 * `places/reorder` to look up each place's day assignment.
 */
export async function persistOp(
  tripId: string,
  op: DocOp,
  doc: Doc,
  registry: DayRegistry,
  knownServerIds: Set<string>,
): Promise<PersistOutcome> {
  try {
    switch (op.kind) {
      case "place/upsert": {
        const dayId = op.place.day !== undefined ? await registry.ensureId(tripId, op.place.day) : null;
        const payload = placeToBackendCreate(op.place, dayId);
        if (knownServerIds.has(op.place.id)) {
          await placesApi.update(tripId, op.place.id, payload);
          return { ok: true };
        }
        const created = await placesApi.add(tripId, payload);
        knownServerIds.add(created.id);
        return created.id === op.place.id ? { ok: true } : { ok: true, idChange: { from: op.place.id, to: created.id } };
      }
      case "place/delete": {
        if (!knownServerIds.has(op.id)) return { ok: true }; // never persisted -- nothing to delete
        await placesApi.delete(tripId, op.id);
        knownServerIds.delete(op.id);
        return { ok: true };
      }
      case "places/reorder": {
        const byId = new Map(doc.places.map((p) => [p.id, p]));
        const items: { id: string; position: number; day_id?: string | null }[] = [];
        for (let i = 0; i < op.ids.length; i++) {
          const id = op.ids[i];
          if (!knownServerIds.has(id)) continue; // its own place/upsert op will set its position on create
          const place = byId.get(id);
          const dayId = place?.day !== undefined ? (registry.idFor(place.day) ?? null) : null;
          items.push({ id, position: i + 1, day_id: dayId });
        }
        if (items.length > 0) await placesApi.reorder(tripId, items);
        return { ok: true };
      }
      case "days/set": {
        for (let n = 1; n <= op.days; n++) {
          if (!registry.idFor(n)) await registry.ensureId(tripId, n);
        }
        return { ok: true };
      }
      case "expense/upsert": {
        const { splits, ...payload } = expenseToBackendCreate(op.expense);
        if (knownServerIds.has(op.expense.id)) {
          await expensesApi.update(tripId, op.expense.id, payload);
          return { ok: true };
        }
        const created = await expensesApi.create(tripId, { ...payload, splits });
        knownServerIds.add(created.id);
        return created.id === op.expense.id ? { ok: true } : { ok: true, idChange: { from: op.expense.id, to: created.id } };
      }
      case "expense/delete": {
        if (!knownServerIds.has(op.id)) return { ok: true };
        await expensesApi.delete(tripId, op.id);
        knownServerIds.delete(op.id);
        return { ok: true };
      }
      case "reservation/upsert": {
        const payload = reservationToBackendCreate(op.reservation);
        if (knownServerIds.has(op.reservation.id)) {
          await reservationsApi.update(tripId, op.reservation.id, payload);
          return { ok: true };
        }
        const created = await reservationsApi.create(tripId, payload);
        knownServerIds.add(created.id);
        return created.id === op.reservation.id
          ? { ok: true }
          : { ok: true, idChange: { from: op.reservation.id, to: created.id } };
      }
      case "reservation/delete": {
        if (!knownServerIds.has(op.id)) return { ok: true };
        await reservationsApi.delete(tripId, op.id);
        knownServerIds.delete(op.id);
        return { ok: true };
      }
      case "checklist/upsert": {
        const payload = checklistToBackendCreate(op.item);
        if (knownServerIds.has(op.item.id)) {
          await checklistsApi.update(tripId, op.item.id, payload);
          return { ok: true };
        }
        const created = await checklistsApi.create(tripId, payload);
        knownServerIds.add(created.id);
        return created.id === op.item.id ? { ok: true } : { ok: true, idChange: { from: op.item.id, to: created.id } };
      }
      case "checklist/delete": {
        if (!knownServerIds.has(op.id)) return { ok: true };
        await checklistsApi.delete(tripId, op.id);
        knownServerIds.delete(op.id);
        return { ok: true };
      }
      case "trip/meta": {
        const patch: { title?: string; budget_target?: number; currency?: string } = {};
        if (op.title !== undefined) patch.title = op.title;
        if (op.budget !== undefined) patch.budget_target = op.budget;
        if (op.currency !== undefined) patch.currency = op.currency;
        await tripsApi.update(tripId, patch);
        return { ok: true };
      }
    }
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
