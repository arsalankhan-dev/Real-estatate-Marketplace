import "server-only";

import { isValidAdminPasswordHash } from "./admin-password";

export type ProductionAdminCredentials = Readonly<{
  username: string | null;
  email: string | null;
  passwordHash: string;
}>;

export function getProductionAdminCredentials():
  | ProductionAdminCredentials
  | null {
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const username = process.env.ADMIN_USERNAME || null;
  const email = process.env.ADMIN_EMAIL || null;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;

  if (
    (!username && !email) ||
    (username !== null &&
      (!/^[A-Za-z0-9._-]{1,64}$/.test(username) ||
        username.trim() !== username)) ||
    (email !== null &&
      (email.length > 254 ||
        email.trim() !== email ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
    !isValidAdminPasswordHash(passwordHash)
  ) {
    return null;
  }

  return { username, email, passwordHash };
}

export function isProductionAdminAuthenticationConfigured(): boolean {
  return getProductionAdminCredentials() !== null;
}

export function matchesProductionAdminIdentity(
  identity: string,
  credentials: ProductionAdminCredentials,
): boolean {
  if (
    identity.length === 0 ||
    identity.length > 254 ||
    identity !== identity.trim()
  ) {
    return false;
  }

  const normalizedIdentity = identity.toLowerCase();
  return (
    credentials.username?.toLowerCase() === normalizedIdentity ||
    credentials.email?.toLowerCase() === normalizedIdentity
  );
}
