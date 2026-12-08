import { afterEach, describe, expect, it, vi } from "vitest";
import { signInWithGoogle } from "./googleAuth";

type Config = { client_id: string; callback: (res: { access_token?: string }) => void };

/** Stands in for Google's script and its userinfo endpoint. */
function stubGoogle(info: object) {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "123-test.apps.googleusercontent.com");
  vi.stubGlobal("window", {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: Config) => ({ requestAccessToken: () => cfg.callback({ access_token: "tok" }) }),
        },
      },
    },
  });
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => info })));
}

describe("signInWithGoogle", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns the profile Google reports", async () => {
    stubGoogle({ email: "rahim@gmail.com", name: "Rahim", email_verified: true });

    await expect(signInWithGoogle()).resolves.toMatchObject({ email: "rahim@gmail.com", accessToken: "tok" });
  });

  it("refuses an unverified email", async () => {
    stubGoogle({ email: "rahim@gmail.com", email_verified: false });

    await expect(signInWithGoogle()).rejects.toThrow(/verified/i);
  });

  it("says so when no client ID is configured", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");

    await expect(signInWithGoogle()).rejects.toThrow(/isn't set up/i);
  });
});
