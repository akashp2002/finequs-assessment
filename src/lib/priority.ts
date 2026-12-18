import { elapsed, shift } from "./clock";
import { blocked, displayTime, type Lead } from "./demo";

const waitMinutes = { retry: 240, answered: 1440 };
const order = [
  "overdue",
  "due",
  "hot",
  "warm",
  "new",
  "retry",
  "other",
  "held",
] as const;
type Tier = (typeof order)[number];
type Decision = { tier: Tier; reason: string };

export function assess(lead: Lead, now: string): Decision {
  const day = now.slice(0, 10);
  if (blocked(lead)) return { tier: "held", reason: "Do not contact" };
  if (lead.follow) {
    if (lead.follow > now)
      return {
        tier: "held",
        reason: "Scheduled · " + displayTime(lead.follow, day),
      };
    if (lead.follow === now) return { tier: "due", reason: "Callback due now" };
    return {
      tier: "overdue",
      reason: "Overdue by " + elapsed(lead.follow, now),
    };
  }
  const last = lead.history[0];
  const retry = lead.status === "No answer";
  if (last) {
    const ready = shift(
      last.at,
      retry ? waitMinutes.retry : waitMinutes.answered,
    );
    if (ready > now)
      return {
        tier: "held",
        reason:
          (retry ? "Retry after " : "Available ") + displayTime(ready, day),
      };
  }
  if (retry) return { tier: "retry", reason: "No answer · Ready to retry" };
  if (lead.interest === "Hot") return { tier: "hot", reason: "High interest" };
  if (lead.interest === "Warm")
    return { tier: "warm", reason: "Warm · Follow up" };
  if (lead.status === "New") return { tier: "new", reason: "First contact" };
  return {
    tier: "other",
    reason: lead.interest === "Cold" ? "Low interest" : "Unrated follow-up",
  };
}

export function rankLeads(leads: Lead[], now: string) {
  const decisions = new Map(leads.map((l) => [l.id, assess(l, now)]));
  const decision = (l: Lead) => decisions.get(l.id)!;
  const eligible = (l: Lead) => decision(l).tier !== "held";
  const overdue = (l: Lead) => decision(l).tier === "overdue";
  const waitingSince = (l: Lead) => l.history[0]?.at ?? l.createdAt;
  const queue = leads
    .filter(eligible)
    .sort(
      (a, b) =>
        order.indexOf(decision(a).tier) - order.indexOf(decision(b).tier) ||
        a.follow.localeCompare(b.follow) ||
        waitingSince(a).localeCompare(waitingSince(b)) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id - b.id,
    );
  return { queue, eligible, overdue, reason: (l: Lead) => decision(l).reason };
}
