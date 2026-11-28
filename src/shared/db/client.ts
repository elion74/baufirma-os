import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/shared/config/env";
import * as schema from "./schema";

type DatabaseState = ReturnType<typeof createDatabase>;

const globalDatabase = globalThis as typeof globalThis & {
  baufirmaDatabase?: DatabaseState;
};

function createDatabase() {
  const client = postgres(getServerEnv().DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });

  return { client, database: drizzle({ client, schema }) };
}

export function getDatabase(): DatabaseState["database"] {
  globalDatabase.baufirmaDatabase ??= createDatabase();
  return globalDatabase.baufirmaDatabase.database;
}

export async function closeDatabase(): Promise<void> {
  if (globalDatabase.baufirmaDatabase) {
    await globalDatabase.baufirmaDatabase.client.end();
    globalDatabase.baufirmaDatabase = undefined;
  }
}
