const LOCAL_DATABASE_URL_ERROR =
  "Database URLs must be file::memory: or a relative .local/*.db path.";

export function validateLocalDatabaseUrl(databaseUrl: string): string {
  if (databaseUrl === "file::memory:") {
    return databaseUrl;
  }

  if (!databaseUrl.startsWith("file:")) {
    throw new Error(LOCAL_DATABASE_URL_ERROR);
  }

  const providedPath = databaseUrl.slice("file:".length);
  const relativePath = providedPath.startsWith("./")
    ? providedPath.slice("./".length)
    : providedPath;
  const segments = relativePath.split("/");
  const isAllowedRelativePath =
    segments.length >= 2 &&
    segments[0] === ".local" &&
    segments.slice(1).every((segment) => /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(segment)) &&
    segments[segments.length - 1].endsWith(".db");

  if (!isAllowedRelativePath) {
    throw new Error(LOCAL_DATABASE_URL_ERROR);
  }

  return databaseUrl;
}
