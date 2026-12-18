import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { drizzle as local } from "drizzle-orm/pglite";
import { drizzle as hosted } from "drizzle-orm/node-postgres";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { initialize } from "./migrations";
import { istMinute } from "../lib/clock";

export type Database = ReturnType<typeof local> | ReturnType<typeof hosted>;

// Embedded Postgres allows one process per data directory.
function localPath() {
  const dir = path.resolve(".finequs-data");
  mkdirSync(dir, { recursive: true });
  const lock = path.join(dir, "owner");
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const pid = Number(readFileSync(lock, "utf8"));
    try {
      process.kill(pid, 0);
    } catch (check) {
      if ((check as NodeJS.ErrnoException).code !== "ESRCH") throw check;
      unlinkSync(lock);
      writeFileSync(lock, String(process.pid), { flag: "wx" });
      return path.join(dir, "pg");
    }
    throw new Error(
      "Local database in use. Stop the other Finequs server first.",
    );
  }
  return path.join(dir, "pg");
}

async function connect(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL)
    throw new Error("Set DATABASE_URL before deployment");
  if (url) {
    const modes = new URL(url).searchParams.getAll("sslmode");
    if (modes.length !== 1 || modes[0] !== "verify-full")
      throw new Error("Hosted database requires sslmode=verify-full");
  }
  const db = url
    ? hosted(
        new Pool({
          connectionString: url,
          max: 4,
          connectionTimeoutMillis: 10000,
        }),
      )
    : local(new PGlite(localPath()));
  await initialize(db, istMinute(new Date()));
  return db;
}
const shared = globalThis as typeof globalThis & {
  finequsDb?: Promise<Database>;
};
export function database() {
  return (shared.finequsDb ??= connect());
}
