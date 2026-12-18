import {
  PhoneIncoming,
  PhoneMissed,
  CalendarClock,
  PhoneOff,
  ArrowRight,
} from "lucide-react";
import { outcomes, type Outcome } from "@/lib/demo";
export type Draft = { notes: string; outcome: Outcome | ""; follow: string };
export const empty: Draft = { notes: "", outcome: "", follow: "" };
export default function CallForm({
  draft,
  update,
  now,
  save,
}: {
  draft: Draft;
  update: (d: Draft) => void;
  now: string;
  save: (d: Draft) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(draft);
      }}
    >
      <fieldset>
        <legend>Call outcome</legend>
        <div className="options">
          {outcomes.map((o, i) => {
            const Icon = [PhoneIncoming, PhoneMissed, CalendarClock, PhoneOff][
              i
            ];
            return (
              <button
                key={o}
                type="button"
                aria-pressed={draft.outcome === o}
                onClick={() =>
                  update({
                    ...draft,
                    outcome: o,
                    follow: o === "Not interested" ? "" : draft.follow,
                  })
                }
              >
                <Icon size={16} />
                {o}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label>
        Conversation notes
        <textarea
          rows={4}
          value={draft.notes}
          onChange={(e) => update({ ...draft, notes: e.target.value })}
          placeholder="What did you discuss? Add key details and next steps..."
        />
      </label>
      {draft.outcome && draft.outcome !== "Not interested" && (
        <label>
          Follow-up · IST{" "}
          {draft.outcome === "Call back" ? "(required)" : "(optional)"}
          <input
            type="datetime-local"
            required={draft.outcome === "Call back"}
            min={now.slice(0, -2) + "31"}
            value={draft.follow}
            onChange={(e) => update({ ...draft, follow: e.target.value })}
          />
        </label>
      )}
      <div className="actions">
        <small>Demo changes reset on refresh</small>
        <button disabled={!draft.outcome}>
          Save & next <ArrowRight size={17} />
        </button>
      </div>
    </form>
  );
}
