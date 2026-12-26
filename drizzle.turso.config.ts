import type { Config } from "drizzle-kit";
import { validateTursoDatabaseCredentials } from "./src/lib/db/turso-config";

const { url, authToken } = validateTursoDatabaseCredentials(
  process.env.TURSO_DATABASE_URL,
  process.env.TURSO_AUTH_TOKEN,
);

export default {
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: { url, authToken },
} satisfies Config;
