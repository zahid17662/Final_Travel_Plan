/** Accounts kept in this browser, used while the API is unreachable. */

// Earlier builds gave every social sign-in one of these, so they prove nothing.
export const LEGACY_SHARED_PASSWORDS = new Set(["GoogleOAuthUser123!", "SocialUser123!"]);

export function checkLocalLogin<T extends { email: string; password?: string }>(
  users: T[],
  email: string,
  password: string,
): T {
  const wanted = email.trim().toLowerCase();
  const account = users.find((u) => u.email.toLowerCase() === wanted);
  if (!account) {
    throw new Error("No account found for this email on this device. Sign up first, or continue with Google.");
  }
  if (!account.password || LEGACY_SHARED_PASSWORDS.has(account.password)) {
    throw new Error("This account uses Google. Please continue with Google.");
  }
  if (account.password !== password.trim()) {
    throw new Error("Incorrect password. Please try again.");
  }
  return account;
}
