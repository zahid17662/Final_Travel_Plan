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

  const fetchCurrentUser = async () => {
    try {
      const token = localStorage.getItem("tp_auth_token");
      // Only query backend /auth/me if a server JWT token actually exists in storage
      if (!token) {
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

      // Check stored session if backend is offline or unauthorized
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
      const authUser: AuthUser = {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        handle: existing.handle,
        avatar: existing.avatar,
        bio: existing.bio,
      };
      setUser(authUser);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(authUser));
      return authUser;
    }

    // Allow logging into newly created session or demo user
    const newUser: AuthUser = {
      id: `u_${Date.now()}`,
      name: cleanEmail.split("@")[0].replace(/[._]/g, " "),
      email: cleanEmail,
      handle: `@${cleanEmail.split("@")[0].replace(/[^a-z0-9]/g, "") || "traveller"}`,
    };
    users.push({ ...newUser, password: cleanPassword || "Password123!" });
    saveRegisteredUsers(users);

    setUser(newUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newUser));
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

    const newUser: AuthUser = {
      id: `u_${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      handle: `@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "traveller"}`,
      bio: "Excited to explore the world with Travel Plan.",
    };

    users.push({ ...newUser, password: cleanPassword });
    saveRegisteredUsers(users);

    setUser(newUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newUser));
    return newUser;
  };

  const loginWithGoogleAccount = async (account: GoogleAccountProfile): Promise<AuthUser> => {
    const cleanEmail = account.email.trim().toLowerCase();
    const cleanName = account.name.trim();
    const handleName = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "googleuser";

    const authUser: AuthUser = {
      id: `u_google_${cleanEmail.replace(/[^a-z0-9]/g, "_")}`,
      name: cleanName,
      email: cleanEmail,
      handle: `@${handleName.slice(0, 16)}`,
      avatar: account.avatar || "",
      bio: "Signed in with Google Account.",
    };

    const users = getRegisteredUsers();
    const existingIndex = users.findIndex((u) => u.email.toLowerCase() === cleanEmail);
    if (existingIndex >= 0) {
      users[existingIndex] = { ...users[existingIndex], ...authUser };
    } else {
      users.push({ ...authUser, password: "GoogleOAuthUser123!" });
    }
    saveRegisteredUsers(users);

    setUser(authUser);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(authUser));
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

    const user: AuthUser = {
      id: `u_${id}_${Date.now()}`,
      name: profile.name || "Traveler",
      email: profile.email || "user@travelplan.app",
      handle: profile.handle || "@traveler",
      bio: `Signed in via ${provider}.`,
    };

    const users = getRegisteredUsers();
    if (!users.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
      users.push({ ...user, password: "SocialUser123!" });
      saveRegisteredUsers(users);
    }

    setUser(user);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(user));
    return user;
  };

  const loginAsDemo = async (): Promise<AuthUser> => {
    setUser(DEFAULT_DEMO_USER);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_USER));
    return DEFAULT_DEMO_USER;
  };

  const logout = async (): Promise<void> => {
    try {
      const token = localStorage.getItem("tp_auth_token");
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "include",
        // Lets the server revoke this session even when cookies are not sent (cross-origin setups).
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }).catch(() => null);
    } catch {
      // Ignore network errors
    } finally {
      setUser(null);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      localStorage.removeItem("tp_auth_token");
    }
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
