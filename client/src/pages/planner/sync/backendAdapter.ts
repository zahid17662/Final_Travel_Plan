import { daysApi } from "../../../services/api";
import type { CheckItem, Expense, Place, Reservation } from "../seed";

/**
 * Converts between the frontend's local `Doc` shapes (src/pages/planner/seed.ts) and the
 * backend's REST payload shapes (backend/app/schemas/schemas.py). Each direction is a plain,
 * explicit function -- no magic field-name guessing -- so a schema change on either side is a
 * one-line, obviously-correct fix here rather than a silent mismatch elsewhere.
 */

// ----------------- Places -----------------

/** Reused as-is for both create (POST) and update (PUT) -- TripPlaceUpdate accepts the same
 * field set as TripPlaceCreate, day_id included, so there is no separate "update" shape. */
export function placeToBackendCreate(place: Place, dayId: string | null) {
  return {
    name: place.name,
    category: place.category,
    day_id: dayId,
    note: place.note || undefined,
    time: place.time,
    cost: place.cost ?? 0,
    lat: place.lat,
    lng: place.lng,
  };
}

/**
 * `x`/`y` (and `rating`/`photo`) have no backend column -- they are decorative, local-only
 * presentation data derived once when a place is first added. `existing`, when given (the
 * place already in the local Doc, keyed by its pre-reconciliation id), supplies them so a
 * server round-trip never resets the card's position or photo.
 */
export function placeFromBackend(
  resp: { id: string; name: string; category: string; note?: string | null; time?: string | null; cost: number; lat?: number | null; lng?: number | null },
  dayNumber: number | undefined,
  existing?: Partial<Pick<Place, "x" | "y" | "rating" | "photo">>,
): Place {
  return {
    id: resp.id,
    name: resp.name,
    category: resp.category,
    note: resp.note ?? "",
    x: existing?.x ?? 0,
    y: existing?.y ?? 0,
    lat: resp.lat ?? undefined,
    lng: resp.lng ?? undefined,
    day: dayNumber,
    time: resp.time ?? undefined,
    cost: resp.cost,
    rating: existing?.rating,
    photo: existing?.photo,
  };
}

// ----------------- Expenses -----------------

export function expenseToBackendCreate(expense: Expense) {
  const splits =
    expense.split && expense.split.length > 0
      ? expense.split.map((userId) => ({ user_id: userId, share: expense.amount / expense.split!.length }))
      : undefined;
  return {
    amount: expense.amount,
    category: expense.category,
    paid_by: expense.paidBy ?? "",
    description: expense.name,
    splits,
  };
}

export function expenseFromBackend(resp: {
  id: string;
  amount: number;
  category: string;
  paid_by: string;
  description: string;
  splits: { user_id: string; share: number }[];
}): Expense {
  return {
    id: resp.id,
    name: resp.description,
    category: resp.category,
    amount: resp.amount,
    paidBy: resp.paid_by || undefined,
    split: resp.splits.length > 0 ? resp.splits.map((s) => s.user_id) : undefined,
  };
}

// ----------------- Reservations -----------------

export function reservationToBackendCreate(reservation: Reservation) {
  return {
    type: reservation.type,
    title: reservation.name,
    confirmation_no: reservation.confirmation || undefined,
    starts_at: reservation.start || reservation.date || undefined,
    notes: reservation.notes || undefined,
  };
}

export function reservationFromBackend(resp: {
  id: string;
  type: string;
  title: string;
  confirmation_no?: string | null;
  starts_at?: string | null;
}): Reservation {
  return {
    id: resp.id,
    type: resp.type,
    name: resp.title,
    date: resp.starts_at ?? "",
    confirmation: resp.confirmation_no ?? "",
  };
}

// ----------------- Checklist -----------------

export function checklistToBackendCreate(item: CheckItem) {
  return { text: item.text, group: item.group ?? "General", done: item.done };
}

export function checklistFromBackend(resp: { id: string; text: string; group: string; done: boolean }): CheckItem {
  return { id: resp.id, text: resp.text, done: resp.done, group: resp.group };
}

// ----------------- Day registry -----------------

/**
 * The planner's local Doc tags a place with a plain day *number* (1, 2, 3, ...); the backend
 * tracks real Day rows keyed by id. This registry is the single place that resolves between
 * them, creating a Day row on first use (days.create is ON CONFLICT (trip_id, day_number) DO
 * UPDATE, so calling it again for a day_number that already exists is a safe no-op fetch, not
 * a duplicate).
 */
export class DayRegistry {
  private numberToId = new Map<number, string>();
  private idToNumber = new Map<string, number>();

  constructor(existingDays: { id: string; day_number: number }[] = []) {
    for (const d of existingDays) this.set(d.day_number, d.id);
  }

  set(dayNumber: number, dayId: string) {
    this.numberToId.set(dayNumber, dayId);
    this.idToNumber.set(dayId, dayNumber);
  }

  idFor(dayNumber: number): string | undefined {
    return this.numberToId.get(dayNumber);
  }

  numberFor(dayId: string): number | undefined {
    return this.idToNumber.get(dayId);
  }

  async ensureId(tripId: string, dayNumber: number): Promise<string> {
    const cached = this.idFor(dayNumber);
    if (cached) return cached;
    const created = await daysApi.create(tripId, { day_number: dayNumber });
    this.set(dayNumber, created.id);
    return created.id;
  }
}
