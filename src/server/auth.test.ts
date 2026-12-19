import { reserveSuggestion, readJson } from "./requests";
import { it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { initialize } from "./migrations";
import { signIn, expiry, revoke, lifetime } from "./auth";

const pg = new PGlite();
const db = drizzle(pg);
const now = 1700000000000;
const pin = "001234";
beforeAll(() => initialize(db, "2026-12-18T10:15"), 60000);
beforeEach(async () => {
  vi.stubEnv("APP_PIN", pin);
  vi.stubEnv("SESSION_SECRET", "a".repeat(64));
  await pg.exec("truncate finequs.pin_failures,finequs.sessions");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await pg.close();
});
async function issue(old?: string) {
  const result = await signIn(db, pin, now, old);
  if (result.status !== 200) throw new Error("Expected successful login");
  return result.token;
}
it("refuses to issue sessions with missing secrets", async () => {
  vi.stubEnv("SESSION_SECRET", "");
  await expect(issue()).rejects.toThrow();
});
it("accepts leading zeros and rejects a different token", async () => {
  const token = await issue();
  expect(await expiry(db, token, now)).toBe(now + lifetime * 1000);
  expect(await expiry(db, "a".repeat(64), now)).toBe(0);
});
it("expires exactly at eight hours", async () => {
  const token = await issue();
  expect(await expiry(db, token, now + lifetime * 1000)).toBe(0);
});
it("rejects old cookies after logout", async () => {
  const token = await issue();
  await revoke(db, token);
  expect(await expiry(db, token, now)).toBe(0);
});
it("rotates the session on login", async () => {
  const old = await issue();
  const current = await issue(old);
  expect(current).not.toBe(old);
  expect(await expiry(db, old, now)).toBe(0);
});
it("invalidates sessions when the PIN changes", async () => {
  const token = await issue();
  vi.stubEnv("APP_PIN", "345678");
  expect(await expiry(db, token, now)).toBe(0);
});
it("throttles simultaneous attempts and allows login after five minutes", async () => {
  const results = await Promise.all(
    Array.from({ length: 5 }, () => signIn(db, "555555", now)),
  );
  expect(results.filter((r) => r.status === 401)).toHaveLength(4);
  expect(await signIn(db, pin, now + 299999)).toEqual({
    status: 429,
    retryAfter: 1,
  });
  expect((await signIn(db, pin, now + 300000)).status).toBe(200);
});

it("locks one sign-in source without affecting another", async () => {
  for (let attempt = 0; attempt < 5; attempt++) {
    await signIn(db, "555555", now, undefined, "192.0.2.1");
  }
  expect((await signIn(db, pin, now, undefined, "192.0.2.1")).status).toBe(429);
  expect((await signIn(db, pin, now, undefined, "192.0.2.2")).status).toBe(200);
  expect((await signIn(db, pin, now, undefined, "192.0.2.1")).status).toBe(429);
});
it("limits suggestions across callers and releases capacity after a minute", async () => {
  for (let i = 0; i < 10; i++)
    expect(await reserveSuggestion(db, now)).toBe(true);
  expect(await reserveSuggestion(db, now)).toBe(false);
  expect(await reserveSuggestion(db, now + 60000)).toBe(true);
});
it("bounds JSON by bytes even without a content length", async () => {
  const req = () =>
    new Request("https://example.org", {
      method: "POST",
      body: JSON.stringify("₹"),
    });
  expect(await readJson(req(), 4)).toBeNull();
  expect(await readJson(req(), 5)).toBe("₹");
});
