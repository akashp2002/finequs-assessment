import { isDeepStrictEqual } from "node:util";
import { reviewSchema } from "../lib/review";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { outcomes, type Lead, type Entry } from "../lib/demo";
import { assess } from "../lib/priority";
import type { Database } from "./database";
import { leads, logs } from "./schema";

const minute = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/)
  .refine((value) => {
    const ms = Date.parse(value + "Z");
    return (
      Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 16) === value
    );
  });
const input = z.strictObject({
  review: reviewSchema.optional(),
  leadId: z.int().min(0).max(2147483647),
  version: z.int().min(0),
  outcome: z.enum(outcomes),
  notes: z.string().max(5000),
  follow: z.union([z.literal(""), minute]),
});
export class CallError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export async function listLeads(db: Database): Promise<Lead[]> {
  const rows = await db
    .select()
    .from(leads)
    .leftJoin(logs, eq(leads.id, logs.leadId))
    .orderBy(leads.id, desc(logs.revision));
  const result = new Map<number, Lead>();
  for (const row of rows) {
    const l = row.leads;
    const record: Lead = result.get(l.id) ?? { ...l, history: [] };
    const log = row.call_logs;
    if (log)
      record.history.push({
        ...(log.review ? { review: log.review } : {}),
        at: log.at,
        follow: log.follow,
        notes: log.notes,
        outcome: log.outcome,
      });
    result.set(l.id, record);
  }
  return [...result.values()];
}

export async function recordCall(db: Database, body: unknown, now: string) {
  const parsed = input.safeParse(body);
  if (!parsed.success)
    throw new CallError(
      "Check the call details and keep notes under 5,001 characters.",
    );
  const { leadId, version, outcome, notes, follow, review } = parsed.data;
  if (
    review &&
    (!notes.trim() || outcome === "No answer" || outcome === "Not interested")
  )
    throw new CallError(
      "Review requires conversation notes and a connected call.",
    );
  if (outcome === "Call back" && !follow)
    throw new CallError("Choose a callback time.");
  if (outcome === "Not interested" && follow)
    throw new CallError("Remove the callback for this outcome.");
  await db.transaction(async (tx) => {
    const [lead] = await tx
      .select()
      .from(leads)
      .where(eq(leads.id, leadId))
      .for("update");
    if (!lead) throw new CallError("Lead not found.", 404);
    const history = await tx
      .select()
      .from(logs)
      .where(eq(logs.leadId, leadId))
      .orderBy(desc(logs.revision));
    // An identical retry after a lost response is already committed.
    const previous = history.find((h) => h.revision === version + 1);
    if (
      previous &&
      previous.outcome === outcome &&
      previous.notes === notes &&
      previous.follow === follow &&
      isDeepStrictEqual(previous.review, review ?? null)
    )
      return;
    if (version !== history.length)
      throw new CallError(
        "Lead changed in another tab. Copy your notes before refreshing.",
        409,
      );
    const decision = assess({ ...lead, history }, now);
    if (decision.tier === "held") throw new CallError(decision.reason, 409);
    if (follow && follow <= now)
      throw new CallError("Choose a future follow-up in IST.");
    const entry: Entry = { review, at: now, outcome, notes, follow };
    await tx.insert(logs).values({ ...entry, leadId, revision: version + 1 });
    await tx
      .update(leads)
      .set({
        status: outcome,
        follow,
        interest:
          review?.interest ||
          (lead.interest === "New" ? "Unrated" : lead.interest),
      })
      .where(eq(leads.id, leadId));
  });
}
