// Google Identity & Account Management Service
export interface GoogleSavedAccount {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  initials: string;
  color: string;
}

const STORAGE_KEY = "tp_saved_google_accounts";
const CLIENT_ID_KEY = "tp_google_client_id";

const GOOGLE_COLORS = [
  "bg-[#1976d2]", // Google Blue
  "bg-[#00897b]", // Google Teal
  "bg-[#e53935]", // Google Red
  "bg-[#f57c00]", // Google Amber/Orange
  "bg-[#7b1fa2]", // Google Purple
  "bg-[#388e3c]", // Google Green
];

function pickColor(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = (hash << 5) - hash + email.charCodeAt(i);
    hash |= 0;
  }
  return GOOGLE_COLORS[Math.abs(hash) % GOOGLE_COLORS.length];
}

function computeInitials(name: string, email: string): string {
  const cleanName = name.trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  return email.charAt(0).toUpperCase();
}

export function getGoogleClientId(): string {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || "";
  if (envId.trim()) return envId.trim();
  try {
    return localStorage.getItem(CLIENT_ID_KEY) || "";
  } catch {
    return "";
  }
}

export function setGoogleClientId(id: string): void {
  try {
    if (id.trim()) {
      localStorage.setItem(CLIENT_ID_KEY, id.trim());
    } else {
      localStorage.removeItem(CLIENT_ID_KEY);
    }
  } catch {
    // ignore
  }
}

export function getSavedGoogleAccounts(): GoogleSavedAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveGoogleAccount(acc: { name: string; email: string; avatar?: string }): GoogleSavedAccount {
  const cleanEmail = acc.email.trim().toLowerCase();
  const cleanName = acc.name.trim() || cleanEmail.split("@")[0];
  const list = getSavedGoogleAccounts();

  const id = "g_" + cleanEmail.replace(/[^a-z0-9]/g, "_");
  const record: GoogleSavedAccount = {
    id,
    name: cleanName,
    email: cleanEmail,
    avatar: acc.avatar || "",
    initials: computeInitials(cleanName, cleanEmail),
    color: pickColor(cleanEmail),
  };

  const existingIndex = list.findIndex((item) => item.email.toLowerCase() === cleanEmail);
  if (existingIndex >= 0) {
    list[existingIndex] = { ...list[existingIndex], ...record };
  } else {
    list.unshift(record);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }

  return record;
}

export function removeSavedGoogleAccount(id: string): void {
  try {
    const list = getSavedGoogleAccounts().filter((acc) => acc.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

// Official Google Identity Services OAuth Popup Trigger
export function launchOfficialGooglePopup(
  clientId: string,
  onSuccess: (profile: { name: string; email: string; avatar?: string }) => void,
  onError: (err: Error) => void
): boolean {
  const g = (window as unknown as { google?: { accounts?: { oauth2?: { initTokenClient: (cfg: unknown) => { requestAccessToken: () => void } } } } }).google;
  if (!g?.accounts?.oauth2) {
    return false;
  }

  try {
    const tokenClient = g.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "email profile openid",
      callback: async (res: { access_token?: string; error?: string }) => {
        if (res.error) {
          onError(new Error(res.error));
          return;
        }
        if (!res.access_token) {
          onError(new Error("No access token returned from Google."));
          return;
        }

        try {
          const userinfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${res.access_token}` },
          });
          if (!userinfoRes.ok) {
            throw new Error("Failed to fetch Google profile.");
          }
          const info = await userinfoRes.json();
          onSuccess({
            name: info.name || info.email.split("@")[0],
            email: info.email,
            avatar: info.picture,
          });
        } catch (fetchErr) {
          onError(fetchErr instanceof Error ? fetchErr : new Error("Could not fetch user profile"));
        }
      },
      error_callback: (err: unknown) => {
        onError(new Error(typeof err === "string" ? err : "Google popup closed or blocked."));
      },
    });

    tokenClient.requestAccessToken();
    return true;
  } catch (initErr) {
    onError(initErr instanceof Error ? initErr : new Error("Google OAuth initialization failed."));
    return false;
  }
}
