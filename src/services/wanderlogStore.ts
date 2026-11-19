import { loadTrips, persistTrips, type Trip } from "../data";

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

const HISTORY_KEY = "tp_history";
const TRASH_KEY = "tp_trips_trash";
const HOTELS_KEY = "tp_managed_hotels";
const LOCALE_KEY = "tp_locale";

// ----------------- History -----------------
export function getHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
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

export function recordHistory(item: { tripId: string; title: string; destination: string; action: string }) {
  const list = getHistory();
  const newItem: HistoryItem = {
    id: `h_${Date.now()}`,
    ...item,
    timestamp: Date.now(),
  };
  const filtered = list.filter((h) => !(h.tripId === item.tripId && h.action === item.action));
  const updated = [newItem, ...filtered].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

// ----------------- Trash -----------------
export function getTrash(): TrashItem[] {
  try {
    const raw = localStorage.getItem(TRASH_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function moveToTrash(trip: Trip) {
  const trash = getTrash();
  const trashItem: TrashItem = {
    ...trip,
    deletedAt: Date.now(),
  };
  const updatedTrash = [trashItem, ...trash.filter((t) => t.id !== trip.id)];
  try {
    localStorage.setItem(TRASH_KEY, JSON.stringify(updatedTrash));
  } catch {
    // ignore
  }

  // Remove from active trips
  const active = loadTrips().filter((t) => t.id !== trip.id);
  persistTrips(active);
}

export function restoreFromTrash(tripId: string): Trip | null {
  const trash = getTrash();
  const item = trash.find((t) => t.id === tripId);
  if (!item) return null;

  // Remove from trash
  const remainingTrash = trash.filter((t) => t.id !== tripId);
  try {
    localStorage.setItem(TRASH_KEY, JSON.stringify(remainingTrash));
  } catch {
    // ignore
  }

  // Restore to active trips
  const { deletedAt, ...restoredTrip } = item;
  const active = loadTrips();
  persistTrips([restoredTrip, ...active.filter((t) => t.id !== tripId)]);
  return restoredTrip;
}

export function deletePermanently(tripId: string) {
  const trash = getTrash().filter((t) => t.id !== tripId);
  try {
    localStorage.setItem(TRASH_KEY, JSON.stringify(trash));
  } catch {
    // ignore
  }
}

export function emptyTrash() {
  try {
    localStorage.removeItem(TRASH_KEY);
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

export function getManagedHotels(): ManagedHotel[] {
  try {
    const raw = localStorage.getItem(HOTELS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return DEFAULT_HOTELS;
}

export function addManagedHotel(hotel: Omit<ManagedHotel, "id">): ManagedHotel {
  const hotels = getManagedHotels();
  const record: ManagedHotel = {
    ...hotel,
    id: `mh_${Date.now()}`,
  };
  const updated = [record, ...hotels];
  try {
    localStorage.setItem(HOTELS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return record;
}

export function deleteManagedHotel(id: string) {
  const updated = getManagedHotels().filter((h) => h.id !== id);
  try {
    localStorage.setItem(HOTELS_KEY, JSON.stringify(updated));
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
