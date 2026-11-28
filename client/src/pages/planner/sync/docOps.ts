import type { CheckItem, Doc, Expense, Place, Reservation } from "../seed";

/**
 * Operations the planner can send to (and receive from) the backend, one entity at a time.
 * Every op sets an entity's fields to their final absolute values -- never a relative delta
 * like "increment" or "toggle" -- so applying the same op twice is always a no-op the second
 * time. That idempotence is what lets the live-collab layer (T8) safely re-apply a broadcast
 * for a change this tab already made itself, without tracking who sent what.
 *
 * Deliberately out of scope (per the approved plan): Doc.notes, Doc.attachments and
 * Doc.overview have no backend table, so diffDoc() never emits ops for them -- they stay
 * local-only, same as today.
 */
export type DocOp =
  | { kind: "place/upsert"; place: Place }
  | { kind: "place/delete"; id: string }
  | { kind: "places/reorder"; ids: string[] }
  | { kind: "days/set"; days: number }
  | { kind: "expense/upsert"; expense: Expense }
  | { kind: "expense/delete"; id: string }
  | { kind: "reservation/upsert"; reservation: Reservation }
  | { kind: "reservation/delete"; id: string }
  | { kind: "checklist/upsert"; item: CheckItem }
  | { kind: "checklist/delete"; id: string }
  | { kind: "trip/meta"; title?: string; budget?: number; currency?: string };

type Identified = { id: string };

function diffList<T extends Identified>(prev: T[], next: T[], isEqual: (a: T, b: T) => boolean) {
  const prevById = new Map(prev.map((item) => [item.id, item]));
  const nextIds = next.map((item) => item.id);
  const nextIdSet = new Set(nextIds);

  const upserts = next.filter((item) => {
    const before = prevById.get(item.id);
    return !before || !isEqual(before, item);
  });
  const deletedIds = prev.filter((item) => !nextIdSet.has(item.id)).map((item) => item.id);

  // `applyOp` always appends a newly-upserted item at the end of the list, so a plain
  // "append surviving items in their old order, then new items in next's order" is what
  // replaying the upsert/delete ops above produces with no reorder op at all. Only emit
  // `*/reorder` when `next`'s actual order differs from that natural result -- covers both
  // a pure drag-reorder of existing items AND a new item inserted ahead of existing ones.
  const survivorsInPrevOrder = prev.map((item) => item.id).filter((id) => nextIdSet.has(id));
  const newIdsInNextOrder = nextIds.filter((id) => !prevById.has(id));
  const naturalOrder = [...survivorsInPrevOrder, ...newIdsInNextOrder];
  const orderChanged = naturalOrder.length !== nextIds.length || naturalOrder.some((id, i) => id !== nextIds[i]);

  return { upserts, deletedIds, orderChanged, nextIds };
}

// `x`/`y` are canvas-hash coordinates derived once from the place name for the local map
// mock -- they carry no information the backend stores, so a change in them alone is not a
// "real" edit worth persisting or broadcasting.
const placeEqual = (a: Place, b: Place) =>
  a.name === b.name &&
  a.category === b.category &&
  a.note === b.note &&
  a.lat === b.lat &&
  a.lng === b.lng &&
  a.rating === b.rating &&
  a.day === b.day &&
  a.time === b.time &&
  a.cost === b.cost &&
  a.photo === b.photo;

const expenseEqual = (a: Expense, b: Expense) =>
  a.name === b.name &&
  a.category === b.category &&
  a.amount === b.amount &&
  a.currency === b.currency &&
  a.paidBy === b.paidBy &&
  JSON.stringify(a.split ?? []) === JSON.stringify(b.split ?? []);

// `files` has no backend column (reservations only store one `file_url`), so it is excluded
// here the same way Doc.attachments is: a files-only change stays local, never synced.
const reservationEqual = (a: Reservation, b: Reservation) =>
  a.type === b.type &&
  a.name === b.name &&
  a.date === b.date &&
  a.confirmation === b.confirmation &&
  a.start === b.start &&
  a.end === b.end &&
  a.notes === b.notes;

const checklistEqual = (a: CheckItem, b: CheckItem) =>
  a.text === b.text && a.done === b.done && a.group === b.group;

/** Pure: computes the backend-relevant operations that turn `prev` into `next`. */
export function diffDoc(prev: Doc, next: Doc): DocOp[] {
  const ops: DocOp[] = [];

  const places = diffList(prev.places, next.places, placeEqual);
  for (const place of places.upserts) ops.push({ kind: "place/upsert", place });
  for (const id of places.deletedIds) ops.push({ kind: "place/delete", id });
  if (places.orderChanged) ops.push({ kind: "places/reorder", ids: places.nextIds });

  if (prev.days !== next.days) ops.push({ kind: "days/set", days: next.days });

  const expenses = diffList(prev.expenses, next.expenses, expenseEqual);
  for (const expense of expenses.upserts) ops.push({ kind: "expense/upsert", expense });
  for (const id of expenses.deletedIds) ops.push({ kind: "expense/delete", id });

  const reservations = diffList(prev.reservations, next.reservations, reservationEqual);
  for (const reservation of reservations.upserts) ops.push({ kind: "reservation/upsert", reservation });
  for (const id of reservations.deletedIds) ops.push({ kind: "reservation/delete", id });

  const checklist = diffList(prev.checklist, next.checklist, checklistEqual);
  for (const item of checklist.upserts) ops.push({ kind: "checklist/upsert", item });
  for (const id of checklist.deletedIds) ops.push({ kind: "checklist/delete", id });

  const meta: { title?: string; budget?: number; currency?: string } = {};
  if (prev.title !== next.title) meta.title = next.title;
  if (prev.budget !== next.budget) meta.budget = next.budget;
  if ((prev.currency ?? "USD") !== (next.currency ?? "USD")) meta.currency = next.currency ?? "USD";
  if (Object.keys(meta).length > 0) ops.push({ kind: "trip/meta", ...meta });

  return ops;
}

function upsertById<T extends Identified>(list: T[], item: T): T[] {
  const exists = list.some((x) => x.id === item.id);
  return exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

/** Pure: applies one op to a Doc. Safe to call twice with the same op (see DocOp above). */
export function applyOp(doc: Doc, op: DocOp): Doc {
  switch (op.kind) {
    case "place/upsert":
      return { ...doc, places: upsertById(doc.places, op.place) };
    case "place/delete":
      return { ...doc, places: doc.places.filter((p) => p.id !== op.id) };
    case "places/reorder": {
      const byId = new Map(doc.places.map((p) => [p.id, p]));
      const ordered = op.ids.map((id) => byId.get(id)).filter((p): p is Place => !!p);
      const orderedIds = new Set(op.ids);
      const remaining = doc.places.filter((p) => !orderedIds.has(p.id));
      return { ...doc, places: [...ordered, ...remaining] };
    }
    case "days/set":
      return { ...doc, days: op.days };
    case "expense/upsert":
      return { ...doc, expenses: upsertById(doc.expenses, op.expense) };
    case "expense/delete":
      return { ...doc, expenses: doc.expenses.filter((e) => e.id !== op.id) };
    case "reservation/upsert":
      return { ...doc, reservations: upsertById(doc.reservations, op.reservation) };
    case "reservation/delete":
      return { ...doc, reservations: doc.reservations.filter((r) => r.id !== op.id) };
    case "checklist/upsert":
      return { ...doc, checklist: upsertById(doc.checklist, op.item) };
    case "checklist/delete":
      return { ...doc, checklist: doc.checklist.filter((c) => c.id !== op.id) };
    case "trip/meta":
      return {
        ...doc,
        ...(op.title !== undefined ? { title: op.title } : {}),
        ...(op.budget !== undefined ? { budget: op.budget } : {}),
        ...(op.currency !== undefined ? { currency: op.currency } : {}),
      };
  }
}

/**
 * After a create succeeds, the server-assigned id replaces the local temp id everywhere it
 * appears in the doc, so later edits to that entity target the real record.
 *
 * The live-collab broadcast for this same create can race ahead of this reconciliation (the
 * server broadcasts right after committing, before the HTTP response even reaches this tab),
 * in which case an entry with the real id already exists -- upserted by that broadcast as if
 * it were a brand new entity, since nothing local had that id yet. Renaming the temp entry
 * into `to` at that point would produce two rows for the same place. Drop the temp entry
 * instead; the broadcast's copy is equally authoritative.
 */
export function reconcileId(doc: Doc, from: string, to: string): Doc {
  const dedupeSwap = <T extends Identified>(list: T[]): T[] => {
    if (list.some((x) => x.id === to)) return list.filter((x) => x.id !== from);
    return list.map((x) => (x.id === from ? { ...x, id: to } : x));
  };
  return {
    ...doc,
    places: dedupeSwap(doc.places),
    expenses: dedupeSwap(doc.expenses),
    reservations: dedupeSwap(doc.reservations),
    checklist: dedupeSwap(doc.checklist),
  };
}

/**
 * The corrective op to undo `op`'s optimistic local change after its persistence failed,
 * computed from `prevDoc` (the doc snapshot from right before `op` was applied). Returns null
 * when there is nothing sensible to revert (places/reorder, days/set, trip/meta: cosmetic
 * enough that a toast alone is enough -- see persistOps.ts).
 */
export function revertOp(op: DocOp, prevDoc: Doc): DocOp | null {
  switch (op.kind) {
    case "place/upsert": {
      const before = prevDoc.places.find((p) => p.id === op.place.id);
      return before ? { kind: "place/upsert", place: before } : { kind: "place/delete", id: op.place.id };
    }
    case "place/delete": {
      const before = prevDoc.places.find((p) => p.id === op.id);
      return before ? { kind: "place/upsert", place: before } : null;
    }
    case "expense/upsert": {
      const before = prevDoc.expenses.find((e) => e.id === op.expense.id);
      return before ? { kind: "expense/upsert", expense: before } : { kind: "expense/delete", id: op.expense.id };
    }
    case "expense/delete": {
      const before = prevDoc.expenses.find((e) => e.id === op.id);
      return before ? { kind: "expense/upsert", expense: before } : null;
    }
    case "reservation/upsert": {
      const before = prevDoc.reservations.find((r) => r.id === op.reservation.id);
      return before
        ? { kind: "reservation/upsert", reservation: before }
        : { kind: "reservation/delete", id: op.reservation.id };
    }
    case "reservation/delete": {
      const before = prevDoc.reservations.find((r) => r.id === op.id);
      return before ? { kind: "reservation/upsert", reservation: before } : null;
    }
    case "checklist/upsert": {
      const before = prevDoc.checklist.find((c) => c.id === op.item.id);
      return before ? { kind: "checklist/upsert", item: before } : { kind: "checklist/delete", id: op.item.id };
    }
    case "checklist/delete": {
      const before = prevDoc.checklist.find((c) => c.id === op.id);
      return before ? { kind: "checklist/upsert", item: before } : null;
    }
    default:
      return null;
  }
}
