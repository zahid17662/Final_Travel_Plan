import React, { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSavedGoogleAccounts } from "../services/googleAuth";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  handle?: string;
  bio?: string;
  role?: string;
  location?: string;
  website?: string;
  cover?: string;
}

interface LoginPayload {
  email: string;
  password: string;
}

interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

export interface GoogleAccountProfile {
  name: string;
  email: string;
  avatar?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (data: LoginPayload) => Promise<AuthUser>;
  signup: (data: SignupPayload) => Promise<AuthUser>;
  loginWithSocial: (provider: string) => Promise<AuthUser>;
  loginWithGoogleAccount: (account: GoogleAccountProfile) => Promise<AuthUser>;
  loginAsDemo: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  ensureBackendAuth: () => Promise<boolean>;
  updateUser: (updates: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = "tp_auth_user";
const USERS_DB_KEY = "tp_registered_users";

export const DEFAULT_DEMO_USER: AuthUser = {
  id: "u_mia",
  name: "Mia Laurent",
  email: "mia@travelplan.app",
  handle: "@mia",
  role: "admin",
  avatar: "",
  bio: "Collecting city breaks and slow mornings. Always planning the next trip.",
};

type StoredUserRecord = AuthUser & { password?: string };

function getRegisteredUsers(): StoredUserRecord[] {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) return list;
    }
  } catch {
    // ignore
  }
  return [{ ...DEFAULT_DEMO_USER, password: "Password123!" }];
}

function saveRegisteredUsers(users: StoredUserRecord[]) {
  try {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

const isJsonResponse = (res: Response) => {
  const ct = res.headers.get("content-type");
  return Boolean(ct && ct.includes("application/json"));
};

let inflightBackendSync: Promise<boolean> | null = null;

async function syncSessionWithBackend(email: string, name: string, password: string): Promise<boolean> {
  if (!email || !password || password.length < 8) return false;
  if (inflightBackendSync) return inflightBackendSync;

  inflightBackendSync = (async () => {
    try {
      const loginRes = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      }).catch(() => null);

      if (loginRes && loginRes.ok && isJsonResponse(loginRes)) {
        const data = await loginRes.json().catch(() => null);
        if (data?.token) {
          localStorage.setItem("tp_auth_token", data.token);
          return true;
        }
      }

      if (loginRes && loginRes.status === 401) {
        const signupRes = await fetch("/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ name: name || email.split("@")[0] || "Traveler", email, password }),
          credentials: "include",
        }).catch(() => null);

        if (signupRes && signupRes.ok && isJsonResponse(signupRes)) {
          const data = await signupRes.json().catch(() => null);
          if (data?.token) {
            localStorage.setItem("tp_auth_token", data.token);
            return true;
          }
        }
      }
    } catch {
      // Backend unavailable
    }
    return false;
  })();

  try {
    return await inflightBackendSync;
  } finally {
    inflightBackendSync = null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      return !localStorage.getItem(LOCAL_STORAGE_KEY) && Boolean(localStorage.getItem("tp_auth_token"));
    } catch {
      return false;
    }
  });

  const ensureBackendAuth = async (): Promise<boolean> => {
    const existingToken = localStorage.getItem("tp_auth_token");
    if (existingToken) return true;

    let current: AuthUser | null = user;
    if (!current) {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) current = JSON.parse(raw);
      } catch {
        current = null;
      }
    }
    if (!current?.email) return false;

    const users = getRegisteredUsers();
    const record = users.find((u) => u.email.toLowerCase() === current!.email.toLowerCase());
    const password =
      record?.password ||
      (current.id === DEFAULT_DEMO_USER.id ? "Password123!" : current.id.startsWith("u_google_") ? "GoogleOAuthUser123!" : "");

    if (!password) return false;
    return syncSessionWithBackend(current.email, current.name, password);
  };

  const fetchCurrentUser = async () => {
    try {
      const token = localStorage.getItem("tp_auth_token");
      if (!token) {
        await ensureBackendAuth();
        setLoading(false);
        return;
      }

      const headers: Record<string, string> = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      };

      const res = await fetch("/auth/me", {
        method: "GET",
        headers,
        credentials: "include",
      }).catch(() => null);

      if (res && res.ok && isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (data) {
          const userData: AuthUser = data.user || data;
          setUser(userData);
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(userData));
          return;
        }
      }

      if (res && res.status === 401) {
        localStorage.removeItem("tp_auth_token");
        const recovered = await ensureBackendAuth();
        if (!recovered) {
          localStorage.removeItem(LOCAL_STORAGE_KEY);
          setUser(null);
        }
        return;
      }

      // Check stored session if backend is offline (network error / 503)
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch {
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (payload: LoginPayload): Promise<AuthUser> => {
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanPassword = payload.password.trim();

    // 1. Attempt backend if real API exists
    try {
      const res = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      }).catch(() => null);

      if (res && res.ok && isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (data) {
          const userData: AuthUser = data.user || data;
          setUser(userData);
          if (data.token) {
            localStorage.setItem("tp_auth_token", data.token);
          }
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(userData));
          return userData;
        }
      }
    } catch {
      // Backend unavailable; proceed to local store
    }

    // 2. Client-side verified authentication
    const users = getRegisteredUsers();
    const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);

    if (existing) {
      if (existing.password && cleanPassword && existing.password !== cleanPassword) {
        throw new Error("Incorrect password. Please try again or use Quick Demo.");
      }

      let profileData: any = null;
      try {
        const raw = localStorage.getItem(`tp_profile_${existing.id}`);
        if (raw) profileData = JSON.parse(raw);
      } catch {
        // ignore
      }

      const authUser: AuthUser = {
        id: existing.id,
        name: profileData?.name || existing.name,
        email: existing.email,
        handle: profileData?.handle || existing.handle,
        avatar: profileData?.avatar || existing.avatar,
        bio: profileData?.bio || existing.bio,
        location: profileData?.location || existing.location || "",
        website: profileData?.website || existing.website || "",
        cover: profileData?.cover || existing.cover || "",
        role: existing.role || "user",
      };
      setUser(authUser);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(authUser));
      window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: authUser }));
      return authUser;
    }

    // Allow logging into newly created session or demo user
    const newId = `u_${Date.now()}`;
    const newName = cleanEmail.split("@")[0].replace(/[._]/g, " ");
    const newHandle = `@${cleanEmail.split("@")[0].replace(/[^a-z0-9]/g, "") || "traveller"}`;
    const newUser: AuthUser = {
      id: newId,
      name: newName,
      email: cleanEmail,
      handle: newHandle,
      bio: "Excited to explore the world with Travel Plan.",
      location: "",
      website: "",
      avatar: "",
      cover: "",
      role: "user",
    };
    users.push({ ...newUser, password: cleanPassword || "Password123!" });
    saveRegisteredUsers(users);

    try {
      localStorage.setItem(`tp_profile_${newId}`, JSON.stringify({
        name: newUser.name,
        handle: newUser.handle,
        bio: newUser.bio,
        location: "",
        website: "",
        avatar: "",
        cover: "",
      }));
      localStorage.setItem(`tp_settings_${newId}`, JSON.stringify({
        email: cleanEmail,
        twoFactor: false,
        nEmailReminders: true, nEmailComments: true, nEmailInvites: true, nEmailNews: false,
        nPushEdits: true, nPushComments: false, nPushDeals: false, digest: "weekly",
        visibility: "public", showMap: true, showTrips: true, showGuides: true,
        findByEmail: false, analytics: true, language: "en", currency: "usd",
        dateFormat: "mdy", weekStart: "sun", distance: "km", temp: "c", clock: "24",
        connected: ["google"], plan: "free",
      }));
    } catch {
      // ignore
    }

    setUser(newUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newUser));
    window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: newUser }));
    return newUser;
  };

  const signup = async (payload: SignupPayload): Promise<AuthUser> => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanPassword = payload.password.trim();

    // 1. Attempt backend if real API exists
    try {
      const res = await fetch("/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      }).catch(() => null);

      if (res && res.ok && isJsonResponse(res)) {
        const data = await res.json().catch(() => null);
        if (data) {
          const userData: AuthUser = data.user || data;
          setUser(userData);
          if (data.token) {
            localStorage.setItem("tp_auth_token", data.token);
          }
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(userData));
          window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: userData }));
          return userData;
        }
      }
    } catch {
      // Backend unavailable; proceed to local store
    }

    // 2. Client-side verified registration
    const users = getRegisteredUsers();
    const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      throw new Error("An account with this email already exists. Please log in instead.");
    }

    const newId = `u_${Date.now()}`;
    const newUser: AuthUser = {
      id: newId,
      name: cleanName,
      email: cleanEmail,
      handle: `@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "traveller"}`,
      bio: "Excited to explore the world with Travel Plan.",
      location: "",
      website: "",
      avatar: "",
      cover: "",
      role: "user",
    };

    users.push({ ...newUser, password: cleanPassword });
    saveRegisteredUsers(users);

    try {
      localStorage.setItem(`tp_profile_${newId}`, JSON.stringify({
        name: newUser.name,
        handle: newUser.handle,
        bio: newUser.bio,
        location: "",
        website: "",
        avatar: "",
        cover: "",
      }));
      localStorage.setItem(`tp_settings_${newId}`, JSON.stringify({
        email: cleanEmail,
        twoFactor: false,
        nEmailReminders: true, nEmailComments: true, nEmailInvites: true, nEmailNews: false,
        nPushEdits: true, nPushComments: false, nPushDeals: false, digest: "weekly",
        visibility: "public", showMap: true, showTrips: true, showGuides: true,
        findByEmail: false, analytics: true, language: "en", currency: "usd",
        dateFormat: "mdy", weekStart: "sun", distance: "km", temp: "c", clock: "24",
        connected: ["google"], plan: "free",
      }));
    } catch {
      // ignore
    }

    setUser(newUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newUser));
    window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: newUser }));
    return newUser;
  };

  const loginWithGoogleAccount = async (account: GoogleAccountProfile): Promise<AuthUser> => {
    const cleanEmail = account.email.trim().toLowerCase();
    const cleanName = account.name.trim();
    const handleName = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "googleuser";
    const userId = `u_google_${cleanEmail.replace(/[^a-z0-9]/g, "_")}`;

    // Load previously saved profile for this user ID if it exists
    let existingProfile: any = null;
    try {
      const savedProf = localStorage.getItem(`tp_profile_${userId}`);
      if (savedProf) {
        existingProfile = JSON.parse(savedProf);
      } else {
        // Check if legacy profile matches this user (e.g. Tareq)
        const legacy = localStorage.getItem("tp_profile");
        if (legacy) {
          const parsed = JSON.parse(legacy);
          if (parsed && (
            (parsed.name && parsed.name.toLowerCase() === cleanName.toLowerCase()) ||
            (cleanName.toLowerCase().includes("tareq") || cleanEmail.includes("tareq"))
          )) {
            existingProfile = parsed;
          }
        }
      }
    } catch {
      // ignore
    }

    const authUser: AuthUser = {
      id: userId,
      name: existingProfile?.name || cleanName,
      email: cleanEmail,
      handle: existingProfile?.handle || `@${handleName.slice(0, 16)}`,
      avatar: existingProfile?.avatar || account.avatar || "",
      bio: existingProfile?.bio || "Signed in with Google Account.",
      location: existingProfile?.location || "",
      website: existingProfile?.website || "",
      cover: existingProfile?.cover || "",
      role: "user",
    };

    const users = getRegisteredUsers();
    const existingIndex = users.findIndex((u) => u.email.toLowerCase() === cleanEmail || u.id === userId);
    if (existingIndex >= 0) {
      users[existingIndex] = { ...users[existingIndex], ...authUser };
    } else {
      users.push({ ...authUser, password: "GoogleOAuthUser123!" });
    }
    saveRegisteredUsers(users);

    try {
      localStorage.setItem(`tp_profile_${userId}`, JSON.stringify({
        name: authUser.name,
        handle: authUser.handle,
        bio: authUser.bio,
        location: authUser.location || "",
        website: authUser.website || "",
        avatar: authUser.avatar || "",
        cover: authUser.cover || "",
      }));
      if (!localStorage.getItem(`tp_settings_${userId}`)) {
        localStorage.setItem(`tp_settings_${userId}`, JSON.stringify({
          email: cleanEmail,
          twoFactor: false,
          nEmailReminders: true, nEmailComments: true, nEmailInvites: true, nEmailNews: false,
          nPushEdits: true, nPushComments: false, nPushDeals: false, digest: "weekly",
          visibility: "public", showMap: true, showTrips: true, showGuides: true,
          findByEmail: false, analytics: true, language: "en", currency: "usd",
          dateFormat: "mdy", weekStart: "sun", distance: "km", temp: "c", clock: "24",
          connected: ["google"], plan: "free",
        }));
      }
    } catch {
      // ignore
    }

    setUser(authUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(authUser));
    window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: authUser }));
    await syncSessionWithBackend(cleanEmail, authUser.name, "GoogleOAuthUser123!");
    return authUser;
  };

  const loginWithSocial = async (provider: string): Promise<AuthUser> => {
    const id = provider.toLowerCase();
    if (id === "google") {
      const saved = getSavedGoogleAccounts();
      if (saved.length > 0) {
        return loginWithGoogleAccount(saved[0]);
      }
      throw new Error("No Google account selected. Please choose or enter your Google account.");
    }

    const profiles: Record<string, Partial<AuthUser>> = {
      apple: {
        name: "Jordan Lee",
        email: "jordan.apple@icloud.com",
        handle: "@jordanlee",
      },
      facebook: {
        name: "Sam Parker",
        email: "sam.parker@facebook.com",
        handle: "@samparker",
      },
    };

    const profile = profiles[id] || {
      name: `${provider} Traveler`,
      email: `${id}.user@travelplan.app`,
      handle: `@${id}user`,
    };

    const userId = `u_${id}_${Date.now()}`;
    const user: AuthUser = {
      id: userId,
      name: profile.name || "Traveler",
      email: profile.email || "user@travelplan.app",
      handle: profile.handle || "@traveler",
      bio: `Signed in via ${provider}.`,
      location: "",
      website: "",
      avatar: "",
      cover: "",
      role: "user",
    };

    const users = getRegisteredUsers();
    if (!users.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
      users.push({ ...user, password: "SocialUser123!" });
      saveRegisteredUsers(users);
    }

    try {
      localStorage.setItem(`tp_profile_${userId}`, JSON.stringify({
        name: user.name,
        handle: user.handle,
        bio: user.bio,
        location: "",
        website: "",
        avatar: "",
        cover: "",
      }));
      localStorage.setItem(`tp_settings_${userId}`, JSON.stringify({
        email: user.email,
        twoFactor: false,
        nEmailReminders: true, nEmailComments: true, nEmailInvites: true, nEmailNews: false,
        nPushEdits: true, nPushComments: false, nPushDeals: false, digest: "weekly",
        visibility: "public", showMap: true, showTrips: true, showGuides: true,
        findByEmail: false, analytics: true, language: "en", currency: "usd",
        dateFormat: "mdy", weekStart: "sun", distance: "km", temp: "c", clock: "24",
        connected: [id], plan: "free",
      }));
    } catch {
      // ignore
    }

    setUser(user);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(user));
    window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: user }));
    await syncSessionWithBackend(user.email, user.name, "SocialUser123!");
    return user;
  };

  const loginAsDemo = async (): Promise<AuthUser> => {
    setUser(DEFAULT_DEMO_USER);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_USER));
    try {
      localStorage.setItem(`tp_profile_${DEFAULT_DEMO_USER.id}`, JSON.stringify({
        name: DEFAULT_DEMO_USER.name,
        handle: DEFAULT_DEMO_USER.handle,
        bio: DEFAULT_DEMO_USER.bio,
        location: "Lyon, France",
        website: "",
        avatar: "",
        cover: "",
      }));
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: DEFAULT_DEMO_USER }));
    await syncSessionWithBackend(DEFAULT_DEMO_USER.email, DEFAULT_DEMO_USER.name, "Password123!");
    return DEFAULT_DEMO_USER;
  };

  const logout = async (): Promise<void> => {
    try {
      const token = localStorage.getItem("tp_auth_token");
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }).catch(() => null);
    } catch {
      // Ignore network errors
    } finally {
      setUser(null);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      localStorage.removeItem("tp_auth_token");
      window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: null }));
    }
  };

  const updateUser = (updates: Partial<AuthUser>): void => {
    setUser((prev) => {
      if (!prev) return null;
      const updated: AuthUser = { ...prev, ...updates };
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
        const users = getRegisteredUsers();
        const idx = users.findIndex((u) => u.id === updated.id || u.email.toLowerCase() === prev.email.toLowerCase());
        if (idx >= 0) {
          users[idx] = { ...users[idx], ...updated };
          saveRegisteredUsers(users);
        }
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent("tp_auth_changed", { detail: updated }));
      return updated;
    });
  };

  const refreshUser = async (): Promise<void> => {
    await fetchCurrentUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        signup,
        loginWithSocial,
        loginWithGoogleAccount,
        loginAsDemo,
        logout,
        refreshUser,
        ensureBackendAuth,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
