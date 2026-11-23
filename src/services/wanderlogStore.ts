import { currentUser, loadTrips, persistTrips, type Trip } from "../data";

export interface HistoryItem {
  id: string;
  tripId: string;
  title: string;
  destination: string;
  action: string;
  timestamp: number;
}

export interface TrashItem extends Trip {
  deletedAt: number;
}

export interface ManagedHotel {
  id: string;
  tripId?: string;
  name: string;
  city: string;
  checkIn: string;
  checkOut: string;
  confirmation: string;
  price: number;
  status: "confirmed" | "reserved" | "completed";
}

export interface LocalePrefs {
  language: string;
  currency: string;
  distanceUnit: "km" | "mi";
  temperatureUnit: "c" | "f";
}

const LOCALE_KEY = "tp_locale";
const getUid = (userId?: string) => userId || currentUser.id || "default";

// ----------------- History -----------------
export function getHistory(userId?: string): HistoryItem[] {
  const uid = getUid(userId);
  try {
    const raw = localStorage.getItem(`tp_history_${uid}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  if (uid === "u_mia") {
    return [
      {
        id: "h_1",
        tripId: "coxs-bazar",
        title: "Trip to Cox's Bazar",
        destination: "Cox's Bazar, Bangladesh",
        action: "Viewed trip & itinerary",
        timestamp: Date.now() - 1000 * 60 * 5,
      },
      {
        id: "h_2",
        tripId: "london-oct",
        title: "Trip to London",
        destination: "London, United Kingdom",
        action: "Updated places to visit",
        timestamp: Date.now() - 1000 * 60 * 45,
      },
      {
        id: "h_3",
        tripId: "kyoto-spring",
        title: "Kyoto in spring",
        destination: "Kyoto, Japan",
        action: "Optimized Day 1 route",
        timestamp: Date.now() - 1000 * 60 * 60 * 3,
      },
    ];
  }
  return [];
}

export function recordHistory(item: { tripId: string; title: string; destination: string; action: string }, userId?: string) {
  const uid = getUid(userId);
  const list = getHistory(uid);
  const newItem: HistoryItem = {
    id: `h_${Date.now()}`,
    ...item,
    timestamp: Date.now(),
  };
  const filtered = list.filter((h) => !(h.tripId === item.tripId && h.action === item.action));
  const updated = [newItem, ...filtered].slice(0, 30);
  try {
    localStorage.setItem(`tp_history_${uid}`, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function clearHistory(userId?: string) {
  const uid = getUid(userId);
  try {
    localStorage.removeItem(`tp_history_${uid}`);
  } catch {
    // ignore
  }
}

// ----------------- Trash -----------------
export function getTrash(userId?: string): TrashItem[] {
  const uid = getUid(userId);
  try {
    const raw = localStorage.getItem(`tp_trips_trash_${uid}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function moveToTrash(trip: Trip, userId?: string) {
  const uid = getUid(userId);
  const trash = getTrash(uid);
  const trashItem: TrashItem = {
    ...trip,
    deletedAt: Date.now(),
  };
  const updatedTrash = [trashItem, ...trash.filter((t) => t.id !== trip.id)];
  try {
    localStorage.setItem(`tp_trips_trash_${uid}`, JSON.stringify(updatedTrash));
  } catch {
    // ignore
  }

  // Remove from active trips
  const active = loadTrips(uid).filter((t) => t.id !== trip.id);
  persistTrips(active, uid);
}

export function restoreFromTrash(tripId: string, userId?: string): Trip | null {
  const uid = getUid(userId);
  const trash = getTrash(uid);
  const item = trash.find((t) => t.id === tripId);
  if (!item) return null;

  // Remove from trash
  const remainingTrash = trash.filter((t) => t.id !== tripId);
  try {
    localStorage.setItem(`tp_trips_trash_${uid}`, JSON.stringify(remainingTrash));
  } catch {
    // ignore
  }

  // Restore to active trips
  const { deletedAt, ...restoredTrip } = item;
  const active = loadTrips(uid);
  persistTrips([restoredTrip, ...active.filter((t) => t.id !== tripId)], uid);
  return restoredTrip;
}

export function deletePermanently(tripId: string, userId?: string) {
  const uid = getUid(userId);
  const trash = getTrash(uid).filter((t) => t.id !== tripId);
  try {
    localStorage.setItem(`tp_trips_trash_${uid}`, JSON.stringify(trash));
  } catch {
    // ignore
  }
}

export function emptyTrash(userId?: string) {
  const uid = getUid(userId);
  try {
    localStorage.removeItem(`tp_trips_trash_${uid}`);
  } catch {
    // ignore
  }
}

// ----------------- Managed Hotels -----------------
const DEFAULT_HOTELS: ManagedHotel[] = [
  {
    id: "mh_1",
    tripId: "coxs-bazar",
    name: "Sayeman Beach Resort",
    city: "Cox's Bazar",
    checkIn: "2026-11-04",
    checkOut: "2026-11-08",
    confirmation: "SAYE-88219",
    price: 145,
    status: "confirmed",
  },
  {
    id: "mh_2",
    tripId: "london-oct",
    name: "The Larkspur Hotel",
    city: "London",
    checkIn: "2026-11-02",
    checkOut: "2026-11-07",
    confirmation: "LON-44210",
    price: 226,
    status: "confirmed",
  },
  {
    id: "mh_3",
    tripId: "paris-sep",
    name: "Maison Seine Boutique Hotel",
    city: "Paris",
    checkIn: "2026-09-26",
    checkOut: "2026-09-30",
    confirmation: "PAR-90412",
    price: 189,
    status: "completed",
  },
];

export function getManagedHotels(userId?: string): ManagedHotel[] {
  const uid = getUid(userId);
  try {
    const raw = localStorage.getItem(`tp_managed_hotels_${uid}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  if (uid === "u_mia") {
    return DEFAULT_HOTELS;
  }
  return [];
}

export function addManagedHotel(hotel: Omit<ManagedHotel, "id">, userId?: string): ManagedHotel {
  const uid = getUid(userId);
  const hotels = getManagedHotels(uid);
  const record: ManagedHotel = {
    ...hotel,
    id: `mh_${Date.now()}`,
  };
  const updated = [record, ...hotels];
  try {
    localStorage.setItem(`tp_managed_hotels_${uid}`, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return record;
}

export function deleteManagedHotel(id: string, userId?: string) {
  const uid = getUid(userId);
  const updated = getManagedHotels(uid).filter((h) => h.id !== id);
  try {
    localStorage.setItem(`tp_managed_hotels_${uid}`, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

// ----------------- Locale & Preferences -----------------
export function getLocalePreferences(): LocalePrefs {
  try {
    const raw = localStorage.getItem(LOCALE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    language: "en",
    currency: "USD",
    distanceUnit: "km",
    temperatureUnit: "c",
  };
}

export function setLocalePreferences(prefs: LocalePrefs) {
  try {
    localStorage.setItem(LOCALE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
