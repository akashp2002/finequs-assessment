import { afterEach, expect, it, vi } from "vitest";
import { suggest, requestSchema } from "./assist";
const now = "2026-12-31T11:30";
const summary = "Ready to apply.";
const action = "Call back tomorrow at 11 AM.";
const input = { notes: summary + " " + action, outcome: "Call back" as const };
afterEach(() => {
  vi.unstubAllGlobals();
});
it("labels offline previews and resolves IST across years without a network call", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  expect(await suggest(input, now)).toMatchObject({
    review: { source: "preview", interest: "Hot", action, summary },
    proposed: "2027-01-01T11:00",
  });
  expect(send).not.toHaveBeenCalled();
});
it("does not guess a date, revive past times or classify callback requests as interest", async () => {
  for (const notes of [
    "Call back later",
    "Call back today at 9 AM",
    "Call back tomorrow at 2 PM or 4 PM",
    "Call back tomorrow after 5 PM",
  ]) {
    expect(await suggest({ ...input, notes }, now)).toMatchObject({
      proposed: "",
      review: { interest: "" },
    });
  }
});
it("rejects empty, oversized and disconnected calls", () => {
  for (const change of [
    { notes: " " },
    { notes: "x".repeat(5001) },
    { outcome: "No answer" },
    { outcome: "Not interested" },
  ])
    expect(requestSchema.safeParse({ ...input, ...change }).success).toBe(
      false,
    );
});
function mock(data: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify(data) }] },
          },
        ],
      }),
    ),
  );
}
it("checks structured Gemini output against the submitted notes", async () => {
  mock({ summary, action, evidence: summary, interest: "Hot" });
  expect(await suggest(input, now, "test")).toMatchObject({
    review: { summary, action, source: "gemini", interest: "Hot" },
    proposed: "2027-01-01T11:00",
  });
  mock({
    summary: "Approved loan",
    action: "Call tomorrow at 3 PM",
    evidence: "Guaranteed",
    interest: "Hot",
  });
  expect(await suggest(input, now, "test")).toMatchObject({
    review: { summary: "", action: "", interest: "" },
    proposed: "",
  });
});
it("does not substitute previews for malformed results, quota errors or timeouts", async () => {
  mock({ summary });
  await expect(suggest(input, now, "test")).rejects.toThrow();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error("timeout")),
  );
  for (let i = 0; i < 2; i++)
    await expect(suggest(input, now, "test")).rejects.toThrow();
});
