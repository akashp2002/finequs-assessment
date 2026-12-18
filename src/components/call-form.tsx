import Assistance from "./assistance";
import type { Review } from "@/lib/review";
import { shift } from "@/lib/clock";
import {
  PhoneIncoming,
  PhoneMissed,
  CalendarClock,
  PhoneOff,
  ArrowRight,
} from "lucide-react";
import { outcomes, type Outcome } from "@/lib/demo";
export type Draft = {
  review?: Review;
  notes: string;
  outcome: Outcome | "";
  follow: string;
};
export const empty: Draft = { notes: "", outcome: "", follow: "" };
export default function CallForm({
  lock,
  draft,
  update,
  now,
  nextName,
  saving,
  error,
  save,
}: {
  lock: () => void;
  draft: Draft;
  update: (d: Draft) => void;
  now: string;
  nextName?: string;
  saving: boolean;
  error: string;
  save: (d: Draft) => void;
}) {
  const later = (minutes: number) => shift(now, minutes);
  const presets = [
    ["In 30 min", later(30)],
    ["In 1 hour", later(60)],
    ["Tomorrow, 10 AM", later(1440).slice(0, 10) + "T10:00"],
  ];
  const required = draft.outcome === "Call back";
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
                onClick={(event) => {
                  const form = event.currentTarget.form;
                  update({
                    ...draft,
                    outcome: o,
                    review: o === draft.outcome ? draft.review : undefined,
                    follow: o === "Not interested" ? "" : draft.follow,
                  });
                  requestAnimationFrame(() =>
                    form
                      ?.querySelector(".schedule, .warning")
                      ?.scrollIntoView({ block: "nearest" }),
                  );
                }}
              >
                <Icon size={16} />
                {o}
              </button>
            );
          })}
        </div>
      </fieldset>
      {draft.outcome === "Not interested" ? (
        <p className="warning" role="status">
          Saving will remove this lead from the queue and cancel any callback.
        </p>
      ) : (
        draft.outcome && (
          <div className="schedule">
            <label htmlFor="follow">
              Follow-up · IST {required ? "(required)" : "(optional)"}
            </label>
            <div className="timeChoices">
              <input
                id="follow"
                type="datetime-local"
                required={required}
                min={later(1)}
                value={draft.follow}
                onChange={(e) => update({ ...draft, follow: e.target.value })}
              />
              {presets.map(([label, value]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={value === draft.follow}
                  onClick={() => update({ ...draft, follow: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )
      )}
      <label>
        Conversation notes
        <textarea
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              (e.ctrlKey || e.metaKey) &&
              !e.nativeEvent.isComposing
            ) {
              const trigger =
                e.currentTarget.form?.querySelector<HTMLButtonElement>(
                  ".assistTrigger",
                );
              if (trigger) {
                e.preventDefault();
                if (!e.repeat) trigger.click();
              }
            }
          }}
          rows={3}
          maxLength={5000}
          value={draft.notes}
          onChange={(e) =>
            update({ ...draft, notes: e.target.value, review: undefined })
          }
          placeholder="Add key details and agreed next steps…"
        />
      </label>
      {(draft.outcome === "Answered" || draft.outcome === "Call back") && (
        <Assistance
          key={draft.outcome + draft.notes}
          draft={draft}
          update={update}
          now={now}
          lock={lock}
        />
      )}
      <div className="actions">
        <div>
          <span className="preview">
            {nextName ? (
              <>
                Next up <strong>{nextName}</strong>
              </>
            ) : (
              "Last call in queue"
            )}
          </span>
          {error ? (
            <small role="alert" className="late">
              {error}
            </small>
          ) : (
            <small>Save to update call history</small>
          )}
        </div>
        <button disabled={saving || !draft.outcome}>
          {saving ? "Saving…" : nextName ? "Save & next" : "Save call"}
          {nextName && <ArrowRight size={17} />}
        </button>
      </div>
    </form>
  );
}
