import { currentUser, loadTrips } from "./index";

export type Profile = {
  name: string;
  handle: string;
  bio: string;
  location: string;
  website: string;
  avatar: string;
  cover: string;
};

export type Settings = {
  email: string;
  twoFactor: boolean;
  nEmailReminders: boolean;
  nEmailComments: boolean;
  nEmailInvites: boolean;
  nEmailNews: boolean;
  nPushEdits: boolean;
  nPushComments: boolean;
  nPushDeals: boolean;
  digest: string;
  visibility: string;
  showMap: boolean;
  showTrips: boolean;
  showGuides: boolean;
  findByEmail: boolean;
  analytics: boolean;
  language: string;
  currency: string;
  dateFormat: string;
  weekStart: string;
  distance: string;
  temp: string;
  clock: string;
  connected: string[];
  plan: string;
};

export const getActiveUserId = (): string => {
  try {
    const raw = localStorage.getItem("tp_auth_user");
    if (raw) {
      const u = JSON.parse(raw);
      if (u?.id) return u.id;
    }
  } catch {
    // ignore
  }
  return "u_mia";
};

export const getActiveUserObject = (fallbackUser?: any) => {
  if (fallbackUser && fallbackUser.name) return fallbackUser;
  try {
    const raw = localStorage.getItem("tp_auth_user");
    if (raw) {
      const u = JSON.parse(raw);
      if (u) return u;
    }
  } catch {
    // ignore
  }
  return {
    id: "u_mia",
    name: currentUser.name,
    email: currentUser.email,
    handle: currentUser.handle,
    bio: currentUser.bio,
    avatar: "",
    location: "Lyon, France",
    website: "",
    cover: "",
  };
};

export const defaultProfile: Profile = {
  name: currentUser.name,
  handle: currentUser.handle,
  bio: "Collecting city breaks and slow mornings. Always planning the next trip.",
  location: "Lyon, France",
  website: "",
  avatar: "",
  cover: "",
};

export const defaultSettings: Settings = {
  email: currentUser.email,
  twoFactor: false,
  nEmailReminders: true,
  nEmailComments: true,
  nEmailInvites: true,
  nEmailNews: false,
  nPushEdits: true,
  nPushComments: false,
  nPushDeals: false,
  digest: "weekly",
  visibility: "public",
  showMap: true,
  showTrips: true,
  showGuides: true,
  findByEmail: false,
  analytics: true,
  language: "en",
  currency: "usd",
  dateFormat: "mdy",
  weekStart: "sun",
  distance: "km",
  temp: "c",
  clock: "24",
  connected: ["google"],
  plan: "free",
};

export const getDefaultProfileForUser = (user?: any): Profile => {
  const u = getActiveUserObject(user);
  const name = u.name || "Traveler";
  const handle = u.handle || `@${name.toLowerCase().replace(/[^a-z0-9]/g, "") || "traveler"}`;
  return {
    name,
    handle,
    bio: u.bio || "Collecting city breaks and slow mornings. Always planning the next trip.",
    location: u.location || "",
    website: u.website || "",
    avatar: u.avatar || "",
    cover: u.cover || "",
  };
};

export const getDefaultSettingsForUser = (user?: any): Settings => {
  const u = getActiveUserObject(user);
  return {
    ...defaultSettings,
    email: u.email || "user@travelplan.app",
  };
};

export const loadProfile = (userId?: string, fallbackUser?: any): Profile => {
  const uid = userId || getActiveUserId();
  const def = getDefaultProfileForUser(fallbackUser);
  const key = `tp_profile_${uid}`;

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return { ...def, ...JSON.parse(raw) };
    }

    // Migration for Tareq: if legacy tp_profile exists and this is Tareq
    const active = getActiveUserObject(fallbackUser);
    const isTareq = uid.includes("tareq") || (active.name && active.name.toLowerCase().includes("tareq"));
    const legacy = localStorage.getItem("tp_profile");
    if (isTareq && legacy) {
      try {
        const parsed = JSON.parse(legacy);
        if (parsed) {
          const merged = { ...def, ...parsed };
          localStorage.setItem(key, JSON.stringify(merged));
          return merged;
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  return def;
};

export const saveProfile = (p: Profile, userId?: string) => {
  const uid = userId || getActiveUserId();
  const key = `tp_profile_${uid}`;
  try {
    localStorage.setItem(key, JSON.stringify(p));
    // Also keep legacy tp_profile updated for any legacy consumers
    localStorage.setItem("tp_profile", JSON.stringify(p));
  } catch {
    // ignore
  }
};

export const loadSettings = (userId?: string, fallbackUser?: any): Settings => {
  const uid = userId || getActiveUserId();
  const def = getDefaultSettingsForUser(fallbackUser);
  const key = `tp_settings_${uid}`;

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return { ...def, ...JSON.parse(raw) };
    }

    const legacy = localStorage.getItem("tp_settings");
    if (legacy) {
      try {
        const parsed = JSON.parse(legacy);
        if (parsed) {
          const merged = { ...def, ...parsed };
          localStorage.setItem(key, JSON.stringify(merged));
          return merged;
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  return def;
};

export const saveSettings = (s: Settings, userId?: string) => {
  const uid = userId || getActiveUserId();
  const key = `tp_settings_${uid}`;
  try {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("tp_settings", JSON.stringify(s));
  } catch {
    // ignore
  }
};

const alias: Record<string, string> = {
  "United States": "United States of America",
  USA: "United States of America",
  UK: "United Kingdom",
};

export const countryOfTrip = (destination: string) => {
  const c = destination.split(",").pop()?.trim() ?? "";
  return alias[c] ?? c;
};

export const tripCountries = (userId?: string) => {
  const trips = loadTrips(userId);
  return Array.from(
    new Set(
      trips
        .filter((t) => t.status === "past")
        .map((t) => countryOfTrip(t.destination))
        .filter(Boolean)
    )
  );
};

type Manual = { added: string[]; removed: string[] };

export const loadManual = (userId?: string): Manual => {
  const uid = userId || getActiveUserId();
  const key = `tp_visited_${uid}`;
  try {
    const r = localStorage.getItem(key);
    if (r) return JSON.parse(r) as Manual;

    // Migration for Tareq
    const active = getActiveUserObject();
    const isTareq = uid.includes("tareq") || (active.name && active.name.toLowerCase().includes("tareq"));
    if (isTareq) {
      const legacy = localStorage.getItem("tp_visited");
      if (legacy) {
        const parsed = JSON.parse(legacy) as Manual;
        localStorage.setItem(key, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { added: [], removed: [] };
};

export const visitedCountries = (userId?: string): string[] => {
  const uid = userId || getActiveUserId();
  const m = loadManual(uid);
  return Array.from(new Set([...tripCountries(uid), ...m.added])).filter((c) => !m.removed.includes(c));
};

export const toggleVisited = (name: string, userId?: string): string[] => {
  const uid = userId || getActiveUserId();
  const m = loadManual(uid);
  const now = visitedCountries(uid).includes(name);
  const pastTripsList = tripCountries(uid);
  const next: Manual = now
    ? {
        added: m.added.filter((c) => c !== name),
        removed: pastTripsList.includes(name) ? [...m.removed, name] : m.removed,
      }
    : {
        added: [...m.added, name],
        removed: m.removed.filter((c) => c !== name),
      };
  try {
    localStorage.setItem(`tp_visited_${uid}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return visitedCountries(uid);
};

export const cityOfTrip = (destination: string) => destination.split(",")[0]?.trim() ?? "";

export const tripCities = (userId?: string) => {
  const trips = loadTrips(userId);
  return Array.from(
    new Set(
      trips
        .filter((t) => t.status === "past")
        .map((t) => cityOfTrip(t.destination))
        .filter(Boolean)
    )
  );
};

export const loadManualCities = (userId?: string): Manual => {
  const uid = userId || getActiveUserId();
  const key = `tp_visited_cities_${uid}`;
  try {
    const r = localStorage.getItem(key);
    if (r) return JSON.parse(r) as Manual;

    const active = getActiveUserObject();
    const isTareq = uid.includes("tareq") || (active.name && active.name.toLowerCase().includes("tareq"));
    if (isTareq) {
      const legacy = localStorage.getItem("tp_visited_cities");
      if (legacy) {
        const parsed = JSON.parse(legacy) as Manual;
        localStorage.setItem(key, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { added: [], removed: [] };
};

export const visitedCities = (userId?: string): string[] => {
  const uid = userId || getActiveUserId();
  const m = loadManualCities(uid);
  return Array.from(new Set([...tripCities(uid), ...m.added])).filter((c) => !m.removed.includes(c));
};

export const toggleVisitedCity = (name: string, userId?: string): string[] => {
  const uid = userId || getActiveUserId();
  const m = loadManualCities(uid);
  const now = visitedCities(uid).includes(name);
  const pastTripsList = tripCities(uid);
  const next: Manual = now
    ? {
        added: m.added.filter((c) => c !== name),
        removed: pastTripsList.includes(name) ? [...m.removed, name] : m.removed,
      }
    : {
        added: [...m.added, name],
        removed: m.removed.filter((c) => c !== name),
      };
  try {
    localStorage.setItem(`tp_visited_cities_${uid}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return visitedCities(uid);
};
