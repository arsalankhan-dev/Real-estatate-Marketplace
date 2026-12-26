import type { Config } from "drizzle-kit";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { validateLocalDatabaseUrl } from "./src/lib/db/local-url";
import { validateTursoDatabaseCredentials } from "./src/lib/db/turso-config";

const tursoUrl = process.env.TURSO_DATABASE_URL;
const tursoAuthToken = process.env.TURSO_AUTH_TOKEN;
const hasTursoConfiguration =
  tursoUrl !== undefined || tursoAuthToken !== undefined;

const config = hasTursoConfiguration
  ? (() => {
      const credentials = validateTursoDatabaseCredentials(
        tursoUrl,
        tursoAuthToken,
      );
      return {
        schema: "./src/lib/db/schema.ts",
        out: "./drizzle",
        dialect: "turso" as const,
        dbCredentials: credentials,
      };
    })()
  : (() => {
      const databaseUrl = validateLocalDatabaseUrl(
        process.env.LOCAL_DATABASE_URL ?? "file:.local/dev.db",
      );
      if (databaseUrl !== "file::memory:") {
        const localPath = databaseUrl.slice("file:".length);
        mkdirSync(
          dirname(resolve(process.cwd(), localPath)),
          { recursive: true },
        );
      }
      return {
        schema: "./src/lib/db/schema.ts",
        out: "./drizzle",
        dialect: "sqlite" as const,
        dbCredentials: { url: databaseUrl },
      };
    })();

export default config satisfies Config;
