import { describe, expect, it } from "vitest";
import { checkLocalLogin } from "./localAuth";

const users = [
  { email: "rahim@gmail.com", password: "Secret123" },
  { email: "google.only@gmail.com" },
  { email: "old.google@gmail.com", password: "GoogleOAuthUser123!" },
];

describe("checkLocalLogin", () => {
  it("returns the account for the right password, whatever the email casing", () => {
    expect(checkLocalLogin(users, " Rahim@Gmail.com ", "Secret123")).toBe(users[0]);
  });

  it("rejects a wrong password", () => {
    expect(() => checkLocalLogin(users, "rahim@gmail.com", "nope")).toThrow(/incorrect password/i);
  });

  it("rejects an email that never signed up instead of creating it", () => {
    expect(() => checkLocalLogin(users, "stranger@gmail.com", "anything1")).toThrow(/no account/i);
  });

  it("sends Google accounts to Google, even with the old shared password", () => {
    expect(() => checkLocalLogin(users, "google.only@gmail.com", "anything1")).toThrow(/continue with google/i);
    expect(() => checkLocalLogin(users, "old.google@gmail.com", "GoogleOAuthUser123!")).toThrow(/continue with google/i);
  });
});
