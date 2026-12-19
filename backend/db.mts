import postgres from "postgres";
import { z } from "zod";
import { readdir, readFile } from "node:fs/promises";

export function connect(url = process.env.DATABASE_URL) {
  return postgres(z.url({ protocol: /^postgres(ql)?$/ }).parse(url), {
    max: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(10)
      .parse(process.env.DB_POOL_SIZE),
    idle_timeout: 30,
    connect_timeout: 5,
    onnotice: () => {},
    connection: {
      statement_timeout: 5000,
      lock_timeout: 3000,
      idle_in_transaction_session_timeout: 10000,
    },
  });
}
export type DB = ReturnType<typeof connect>;
export type Tx = postgres.TransactionSql;

export async function migrate(db: DB) {
  const dir = new URL("./migrations/", import.meta.url);
  await db.begin(async (sql) => {
    // Backfills and index builds can outlast the normal five-second API budget.
    await sql`SET LOCAL statement_timeout='15min'`;
    await sql`SELECT pg_advisory_xact_lock(28459317)`;
    await sql`CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())`;
    for (const file of (await readdir(dir))
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      if ((await sql`SELECT 1 FROM migrations WHERE name = ${file}`).length)
        continue;
      await sql.unsafe(await readFile(new URL(file, dir), "utf8"));
      await sql`INSERT INTO migrations(name) VALUES (${file})`;
    }
  });
}
