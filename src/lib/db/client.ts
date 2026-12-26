import "server-only";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { validateLocalDatabaseUrl } from "./local-url";
import { validateTursoDatabaseCredentials } from "./turso-config";
import * as schema from "./schema";

export type ApplicationDatabase = LibSQLDatabase<typeof schema> & {
  $client: Client;
};

export type LocalDatabase = ApplicationDatabase;

export async function createLocalDatabase(
  url?: string,
): Promise<ApplicationDatabase> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The local database factory is unavailable in production.");
  }

  const explicitUrl = url ?? process.env.LOCAL_DATABASE_URL;
  const localUrl = validateLocalDatabaseUrl(explicitUrl ?? "file::memory:");
  const client = createClient({ url: localUrl });
  await client.execute("PRAGMA foreign_keys = ON");
  return drizzle(client, { schema });
}

export async function createTursoDatabase(
  url?: string,
  authToken?: string,
): Promise<ApplicationDatabase> {
  const credentials = validateTursoDatabaseCredentials(
    url ?? process.env.TURSO_DATABASE_URL,
    authToken ?? process.env.TURSO_AUTH_TOKEN,
  );
  const client = createClient(credentials);
  await client.execute("PRAGMA foreign_keys = ON");
  return drizzle(client, { schema });
}
