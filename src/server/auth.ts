import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "./database";

export const cookieName = "finequs_session";
export const lifetime = 8 * 60 * 60;
const windowMs = 5 * 60 * 1000;
const maxFailures = 5;

function credentials() {
  const pin = process.env.APP_PIN;
  const secret = process.env.SESSION_SECRET;
  if (!pin || !/^\d{6}$/.test(pin) || !secret || secret.length < 32)
    throw new Error("Missing or invalid authentication configuration");
  const mac = (value: string) =>
    createHmac("sha256", secret).update(value).digest();
  return {
    matches: (value: string) => timingSafeEqual(mac(value), mac(pin)),
    digest: (token: string) => mac(pin + ":" + token).toString("hex"),
    attemptKey: (source: string) =>
      mac("pin-attempt:" + source).toString("hex"),
  };
}

export async function signIn(
  db: Database,
  pin: string,
  now = Date.now(),
  old?: string,
  source = "local",
) {
  const { matches, digest, attemptKey } = credentials();
  const bucket = attemptKey(source);
  return db.transaction(async (tx) => {
    // Keep the limit consistent across server instances and concurrent requests.
    await tx.execute(sql`select pg_advisory_xact_lock(45707153)`);
    await tx.execute(
      sql`delete from finequs.pin_failures where attempted <= ${now - windowMs}`,
    );
    const attempts = await tx.execute(
      sql`select attempted from finequs.pin_failures where bucket = ${bucket} order by attempted`,
    );
    const retry = (first: number) => ({
      status: 429 as const,
      retryAfter: Math.max(1, Math.ceil((first + windowMs - now) / 1000)),
    });
    if (attempts.rows.length >= maxFailures)
      return retry(Number(attempts.rows[0].attempted));
    if (!matches(pin)) {
      await tx.execute(
        sql`insert into finequs.pin_failures (attempted, bucket) values (${now}, ${bucket})`,
      );
      if (attempts.rows.length + 1 >= maxFailures)
        return retry(Number(attempts.rows[0].attempted));
      return { status: 401 as const };
    }
    await tx.execute(
      sql`delete from finequs.pin_failures where bucket = ${bucket}`,
    );
    await tx.execute(
      sql`delete from finequs.sessions where expires <= ${now} or digest = ${digest(old ?? "")}`,
    );
    const token = randomBytes(32).toString("hex");
    const expires = now + lifetime * 1000;
    await tx.execute(
      sql`insert into finequs.sessions values (${digest(token)},${expires})`,
    );
    return { status: 200 as const, token, expires };
  });
}
export async function expiry(db: Database, token: string, now = Date.now()) {
  if (!/^[a-f0-9]{64}$/.test(token)) return 0;
  const digest = credentials().digest(token);
  const { rows } = await db.execute(
    sql`select expires from finequs.sessions where digest=${digest} and expires>${now}`,
  );
  return Number(rows[0]?.expires ?? 0);
}
export async function revoke(db: Database, token: string) {
  const digest = credentials().digest(token);
  await db.execute(sql`delete from finequs.sessions where digest=${digest}`);
}
