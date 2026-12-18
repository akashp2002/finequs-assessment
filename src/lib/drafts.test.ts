import { it, expect } from "vitest";
import { seed } from "./demo";
import { recover } from "./drafts";
const leads = seed("2026-12-18T11:30");
const draft = {
  outcome: "Answered",
  notes: "Original",
  follow: "",
  review: { summary: "Edited", interest: "Warm", action: "", source: "gemini" },
};
const entry = { id: 0, version: leads[0].history.length, draft };
it("recovers applied reviews and ignores invalid or unknown drafts", () => {
  expect(
    recover(JSON.stringify([null, entry, { ...entry, id: 999 }]), leads),
  ).toEqual([entry]);
});
it("recognizes a committed retry while preserving conflicting notes", () => {
  const saved = {
    ...leads[0],
    history: [
      {
        ...draft,
        at: "2026-12-18T12:00",
      } as (typeof leads)[0]["history"][number],
      ...leads[0].history,
    ],
  };
  expect(recover(JSON.stringify([entry]), [saved])).toEqual([]);
  expect(
    recover(
      JSON.stringify([{ ...entry, draft: { ...draft, notes: "different" } }]),
      [saved],
    ),
  ).toHaveLength(1);
});
