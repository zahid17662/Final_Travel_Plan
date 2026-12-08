// "Continue with Google" through Google Identity Services. Only Google decides who the user is.

export interface GoogleProfile {
  name: string;
  email: string;
  avatar?: string;
  /** Lets our API confirm the sign-in with Google. */
  accessToken: string;
}

type TokenResponse = { access_token?: string; error?: string };

type TokenClientConfig = {
  client_id: string;
  scope: string;
  prompt: string;
  callback: (res: TokenResponse) => void;
  error_callback: (err: { type?: string }) => void;
};

type GoogleSdk = {
  accounts?: { oauth2?: { initTokenClient: (cfg: TokenClientConfig) => { requestAccessToken: () => void } } };
};

/** Public value; set as VITE_GOOGLE_CLIENT_ID at build time. */
export function getGoogleClientId(): string {
  return ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || "").trim();
}

async function fetchProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  const info = res.ok ? await res.json() : null;
  if (!info?.email || info.email_verified === false) {
    throw new Error("Google did not share a verified email address.");
  }
  return { name: info.name || info.email.split("@")[0], email: info.email, avatar: info.picture, accessToken };
}

/** Opens Google's own account window. Call it directly from a click, or the browser blocks it. */
export function signInWithGoogle(): Promise<GoogleProfile> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    return Promise.reject(new Error("Google sign-in isn't set up yet. Please use your email for now."));
  }
  const oauth2 = (window as unknown as { google?: GoogleSdk }).google?.accounts?.oauth2;
  if (!oauth2) {
    return Promise.reject(new Error("Google is still loading. Please try again in a moment."));
  }

  return new Promise((resolve, reject) => {
    oauth2
      .initTokenClient({
        client_id: clientId,
        scope: "openid email profile",
        prompt: "select_account",
        callback: (res) => {
          if (!res.access_token) reject(new Error("Google sign-in was cancelled."));
          else fetchProfile(res.access_token).then(resolve, reject);
        },
        error_callback: (err) => {
          reject(
            new Error(
              err.type === "popup_failed_to_open"
                ? "Your browser blocked the Google window. Allow pop-ups and try again."
                : "Google sign-in was cancelled.",
            ),
          );
        },
      })
      .requestAccessToken();
  });
}
