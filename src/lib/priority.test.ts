import { describe, expect, it } from "vitest";
import { istMinute, shift } from "./clock";
import { seed, type Lead } from "./demo";
import { assess, rankLeads } from "./priority";

const now = "2026-12-31T23:59";
const leads = seed(now);
const ids = (list: Lead[], at = now) =>
  rankLeads(list, at).queue.map((l) => l.id);
describe("callback eligibility", () => {
  it.each(["Opted out", "Not interested"])(
    "excludes %s even with overdue hot callback",
    (status) => {
      const lead = { ...leads[0], status };
      expect(ids([lead])).toEqual([]);
      expect(assess(lead, now).reason).toBe("Do not contact");
    },
  );
  it("moves a callback from future to due to overdue across midnight", () => {
    const lead = leads[29];
    expect(ids([lead])).toEqual([]);
    expect(assess(lead, shift(now, 2)).tier).toBe("due");
    expect(assess(lead, shift(now, 63)).reason).toBe("Overdue by 1h 1m");
  });
  it("honours a specific callback before an ordinary wait expires", () => {
    expect(assess({ ...leads[8], follow: now }, now).tier).toBe("due");
  });
  it.each([
    ["No answer", 240],
    ["Answered", 1440],
  ] as const)("waits after %s until the exact minute", (status, wait) => {
    const lead = {
      ...leads[8],
      status,
      history: [{ ...leads[8].history[0], outcome: status, at: now }],
    };
    expect(ids([lead], shift(now, wait - 1))).toEqual([]);
    expect(ids([lead], shift(now, wait))).toEqual([lead.id]);
  });
  it("converts UTC correctly at IST midnight", () => {
    expect(istMinute(new Date("2026-12-31T18:30Z"))).toBe("2027-01-01T00:00");
  });
});
describe("deterministic order", () => {
  it("orders callbacks, interest, new enquiries, retries and cold leads", () => {
    const cold = { ...leads[5], id: 70, interest: "Cold" };
    const items = [
      cold,
      leads[14],
      leads[17],
      leads[7],
      leads[5],
      leads[4],
      leads[2],
      leads[0],
    ];
    expect(ids(items)).toEqual([0, 2, 4, 5, 7, 17, 14, 70]);
    expect(items[0]).toBe(cold);
  });
  it("uses waiting time, creation and ID to resolve equal appointments", () => {
    const first = leads[0];
    const older = { ...first, createdAt: shift(first.createdAt, -1), id: 20 };
    const longerWait = {
      ...first,
      id: 21,
      history: [{ ...first.history[0], at: shift(first.history[0].at, -1) }],
    };
    const list = [{ ...first, id: 9 }, older, first, longerWait];
    expect(ids(list)).toEqual([21, 20, 0, 9]);
    expect(ids([...list].reverse())).toEqual(ids(list));
  });
  it("compares creation time for untouched leads", () =>
    expect(ids([leads[17], leads[18]])).toEqual([18, 17]));
  it("handles an empty queue", () => expect(ids([])).toEqual([]));
  it("ranks all demo records independently of input order", () => {
    expect(ids([...leads].reverse())).toEqual(ids(leads));
    expect(ids(leads)).toHaveLength(23);
    expect(ids(leads).slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  });
});
