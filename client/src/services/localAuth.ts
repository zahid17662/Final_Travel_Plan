/** Accounts kept in this browser, used while the API is unreachable. */

// Earlier builds gave every social sign-in one of these, so they prove nothing.
export const LEGACY_SHARED_PASSWORDS = new Set(["GoogleOAuthUser123!", "SocialUser123!"]);

const hasPassword = (account: { password?: string }) =>
  Boolean(account.password) && !LEGACY_SHARED_PASSWORDS.has(account.password!);

const findByEmail = <T extends { email: string }>(users: T[], email: string) => {
  const wanted = email.trim().toLowerCase();
  return users.find((u) => u.email.toLowerCase() === wanted);
};

/** For sign-up: the saved account that still needs a password, if there is one for this email. */
export function findAccountToClaim<T extends { email: string; password?: string }>(users: T[], email: string): T | undefined {
  const account = findByEmail(users, email);
  if (account && hasPassword(account)) {
    throw new Error("An account with this email already exists. Please log in instead.");
  }
  return account;
}

export function checkLocalLogin<T extends { email: string; password?: string }>(
  users: T[],
  email: string,
  password: string,
): T {
  const account = findByEmail(users, email);
  if (!account) {
    throw new Error("No account found for this email on this device. Sign up first, or continue with Google.");
  }
  if (!hasPassword(account)) {
    throw new Error("This email has no password yet. Use Sign up to create one, or continue with Google.");
  }
  if (account.password !== password.trim()) {
    throw new Error("Incorrect password. Please try again.");
  }
  return account;
}
