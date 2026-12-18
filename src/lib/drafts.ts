import { z } from "zod";
import { outcomes, type Lead } from "./demo";
import { reviewSchema } from "./review";

const key = "finequs.drafts.v1";
const entry = z.object({
  id: z.int(),
  version: z.int().nonnegative(),
  draft: z.object({
    notes: z.string().max(5000),
    outcome: z.enum([...outcomes, ""]),
    follow: z.string().max(32),
    review: reviewSchema.optional(),
  }),
});
export type DraftEntry = z.infer<typeof entry>;

export function recover(raw: string | null, leads: Lead[]): DraftEntry[] {
  if (!raw) return [];
  const entries = z.array(z.unknown()).parse(JSON.parse(raw));
  return entries.flatMap((value) => {
    const parsed = entry.safeParse(value);
    if (!parsed.success) return [];
    const { id, version, draft } = parsed.data;
    const lead = leads.find((l) => l.id === id);
    if (!lead) return [];
    // A lost response may hide a successful insert at the expected revision.
    const saved = lead.history[lead.history.length - version - 1];
    if (
      saved &&
      saved.notes === draft.notes &&
      saved.outcome === draft.outcome &&
      saved.follow === draft.follow &&
      saved.review?.summary === draft.review?.summary &&
      saved.review?.action === draft.review?.action &&
      saved.review?.interest === draft.review?.interest &&
      saved.review?.source === draft.review?.source
    )
      return [];
    return [parsed.data];
  });
}
export function readDrafts(leads: Lead[]) {
  try {
    return {
      entries: recover(sessionStorage.getItem(key), leads),
      available: true,
    };
  } catch {
    return { entries: [], available: false };
  }
}
export function storeDrafts(entries: DraftEntry[]) {
  try {
    if (entries.length) sessionStorage.setItem(key, JSON.stringify(entries));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
