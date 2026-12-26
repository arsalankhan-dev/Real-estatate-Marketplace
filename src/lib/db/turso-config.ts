export type TursoDatabaseCredentials = Readonly<{
  url: string;
  authToken: string;
}>;

const TURSO_DATABASE_CONFIGURATION_ERROR =
  "TURSO_DATABASE_URL must be a libsql:// or https:// URL and TURSO_AUTH_TOKEN must be set.";

export function validateTursoDatabaseCredentials(
  url: string | undefined,
  authToken: string | undefined,
): TursoDatabaseCredentials {
  if (!url || !authToken || authToken.trim() !== authToken) {
    throw new Error(TURSO_DATABASE_CONFIGURATION_ERROR);
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(TURSO_DATABASE_CONFIGURATION_ERROR);
  }

  if (
    (parsedUrl.protocol !== "libsql:" && parsedUrl.protocol !== "https:") ||
    !parsedUrl.hostname ||
    parsedUrl.username.length > 0 ||
    parsedUrl.password.length > 0 ||
    parsedUrl.search.length > 0 ||
    parsedUrl.hash.length > 0
  ) {
    throw new Error(TURSO_DATABASE_CONFIGURATION_ERROR);
  }

  return { url, authToken };
}
