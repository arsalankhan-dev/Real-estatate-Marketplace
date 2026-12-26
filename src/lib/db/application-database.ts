import "server-only";

import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import {
  createLocalDatabase,
  createTursoDatabase,
  type ApplicationDatabase,
} from "./client";

type DatabaseGlobal = typeof globalThis & {
  __realEstateApplicationDatabase?: Promise<ApplicationDatabase>;
};

export function getApplicationDatabase(): Promise<ApplicationDatabase> {
  const runtime = globalThis as DatabaseGlobal;
  if (!runtime.__realEstateApplicationDatabase) {
    runtime.__realEstateApplicationDatabase = (async () => {
      if (
        process.env.TURSO_DATABASE_URL !== undefined ||
        process.env.TURSO_AUTH_TOKEN !== undefined
      ) {
        return createTursoDatabase();
      }

      if (process.env.NODE_ENV === "production") {
        throw new Error(
          "Production requires TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.",
        );
      }

      await mkdir(resolve(process.cwd(), ".local"), { recursive: true });
      const database = await createLocalDatabase(
        process.env.LOCAL_DATABASE_URL ?? "file:.local/dev.db",
      );
      await migrate(database, {
        migrationsFolder: resolve(process.cwd(), "drizzle"),
      });
      return database;
    })();
  }
  return runtime.__realEstateApplicationDatabase;
}
