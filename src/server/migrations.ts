import { sql } from "drizzle-orm";
import { seed } from "../lib/demo";
import { leads, logs } from "./schema";
import type { Database } from "./database";

// Version 1 stores the dashboard's IST wall times at minute precision.
// The private schema keeps demo records outside the default Supabase public API.
export async function initialize(db: Database, now: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(45707152)`);
    await tx.execute(sql`create schema if not exists finequs`);
    await tx.execute(sql`create table if not exists finequs.leads (
 id integer primary key, created_at text not null, name text not null,
 phone text not null, amount text not null, source text not null,
 interest text not null, status text not null, follow text not null
 )`);
    await tx.execute(sql`create table if not exists finequs.call_logs (
 lead_id integer not null references finequs.leads(id), revision integer not null check (revision>0),
 outcome text not null check (outcome in ('Answered','No answer','Call back','Not interested')),
 notes text not null, follow text not null, at text not null,
 primary key (lead_id,revision)
 )`);
    await tx.execute(sql`create table if not exists finequs.sessions (
 digest text primary key, expires bigint not null
 )`);
    await tx.execute(
      sql`create table if not exists finequs.pin_failures (attempted bigint not null)`,
    );
    await tx.execute(
      sql`alter table finequs.pin_failures add column if not exists bucket text not null default 'legacy'`,
    );
    await tx.execute(
      sql`create index if not exists pin_failures_bucket_attempted on finequs.pin_failures (bucket, attempted)`,
    );
    await tx.execute(
      sql`alter table finequs.call_logs add column if not exists review jsonb`,
    );
    await tx.execute(
      sql`create table if not exists finequs.ai_requests (attempted bigint not null)`,
    );
    if ((await tx.select({ id: leads.id }).from(leads).limit(1)).length) return;
    const records = seed(now);
    await tx.insert(leads).values(
      records.map(({ history, ...record }) => {
        void history;
        return record;
      }),
    );
    await tx.insert(logs).values(
      records.flatMap((l) =>
        l.history.map((entry, i) => ({
          ...entry,
          leadId: l.id,
          revision: l.history.length - i,
        })),
      ),
    );
  });
}
