import { afterAll, beforeAll, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { initialize } from "./migrations";
import { listLeads, recordCall } from "./calls";
import { seed } from "../lib/demo";

const dir = mkdtempSync(join(tmpdir(), "finequs-test-"));
const now = "2026-12-18T11:30";
const original = seed(now);
const callback = {
  leadId: 0,
  version: 3,
  notes: "Requested noon",
  outcome: "Call back",
  follow: "2026-12-18T12:00",
};
let pg: PGlite;
let db: ReturnType<typeof drizzle>;
async function connect() {
  pg = new PGlite(dir);
  db = drizzle(pg);
  await initialize(db, now);
}
beforeAll(connect, 60000);
afterAll(async () => {
  await pg.close();
  rmSync(dir, { recursive: true, force: true });
}, 30000);
it("seeds all 36 histories exactly once", async () => {
  await initialize(db, now);
  expect(await listLeads(db)).toEqual(original);
});
it("rejects invalid outcomes, stale dates and invalid follow-ups", async () => {
  for (const change of [
    { outcome: "invalid" },
    { follow: "" },
    { follow: now },
    { follow: "2027-02-31T12:00" },
    { outcome: "Not interested" },
    { notes: "x".repeat(5001) },
  ]) {
    await expect(
      recordCall(db, { ...callback, ...change }, now),
    ).rejects.toMatchObject({ status: 400 });
  }
});
it("enforces opt-outs, future callbacks and waiting periods on the server", async () => {
  for (const leadId of [32, 34, 29, 8]) {
    await expect(
      recordCall(db, { ...callback, leadId, version: 1 }, now),
    ).rejects.toMatchObject({ status: 409 });
  }
});
it("rolls back a log when updating the lead fails", async () => {
  await pg.exec(
    "alter table finequs.leads add constraint test_failure check (id <> 1 or status <> 'No answer')",
  );
  await expect(
    recordCall(
      db,
      { ...callback, leadId: 1, version: 1, outcome: "No answer", follow: "" },
      now,
    ),
  ).rejects.toThrow();
  expect((await listLeads(db))[1]).toEqual(original[1]);
});
it("handles duplicate requests and stale writes", async () => {
  await Promise.all([
    recordCall(db, callback, now),
    recordCall(db, callback, now),
  ]);
  await expect(
    recordCall(db, { ...callback, notes: "stale" }, now),
  ).rejects.toMatchObject({ status: 409 });
  const [lead] = await listLeads(db);
  expect(lead.history).toHaveLength(4);
  expect(lead.follow).toBe(callback.follow);
});
it("retains callback, notes and do-not-contact state after reopening the database", async () => {
  await recordCall(
    db,
    {
      ...callback,
      leadId: 2,
      version: 1,
      outcome: "Not interested",
      follow: "",
    },
    now,
  );
  await pg.close();
  await connect();
  const records = await listLeads(db);
  expect(records[2]).toMatchObject({ status: "Not interested", follow: "" });
  expect(records[0].history[0]).toMatchObject({
    notes: callback.notes,
    follow: callback.follow,
  });
  expect(records).toHaveLength(36);
}, 60000);

it("keeps edited suggestions separate from notes and detects conflicting retries", async () => {
  const review = {
    source: "preview",
    summary: "Comparing offers",
    action: "Discuss rates",
    interest: "Warm",
  };
  const data = { ...callback, leadId: 3, version: 1, review };
  await recordCall(db, data, now);
  await recordCall(db, data, now);
  const lead = (await listLeads(db))[3];
  expect(lead.interest).toBe("Warm");
  expect(lead.history[0]).toMatchObject({ review, notes: callback.notes });
  await expect(
    recordCall(db, { ...data, review: { ...review, action: "Changed" } }, now),
  ).rejects.toMatchObject({ status: 409 });
});
