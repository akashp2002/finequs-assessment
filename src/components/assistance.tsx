import { useEffect, useRef, useState } from "react";
import { Sparkles, LoaderCircle } from "lucide-react";
import { displayTime } from "@/lib/demo";
import type { Review, Suggestion } from "@/lib/review";
import type { Draft } from "./call-form";
import "./assistance.css";

export default function Assistance({
  draft,
  update,
  now,
  lock,
}: {
  draft: Draft;
  update: (d: Draft) => void;
  now: string;
  lock: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<Suggestion>();
  const [choice, setChoice] = useState<{ original: string; use: boolean }>();
  const [initialInterest, setInitialInterest] = useState("");
  const pending = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function request() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setFailed(false);
    setBusy(true);
    try {
      const response = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: draft.notes, outcome: draft.outcome }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(16000),
        ]),
      });
      if (response.status === 401) {
        lock();
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) {
        setInitialInterest(data.review.interest);
        setChoice(undefined);
        setResult(data);
        requestAnimationFrame(() =>
          panel.current?.scrollIntoView({ block: "nearest" }),
        );
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  const review = draft.review ?? result?.review;
  function edit(changes: Partial<Review>) {
    if (!review) return;
    const changed = { ...review, ...changes };
    if (draft.review) update({ ...draft, review: changed });
    else if (result) setResult({ ...result, review: changed });
  }
  if (!review)
    return (
      <div className="assistLine">
        <button
          type="button"
          className="assistTrigger"
          aria-keyshortcuts="Control+Enter Meta+Enter"
          disabled={busy || !draft.notes.trim()}
          onClick={request}
        >
          {busy ? (
            <LoaderCircle className="motion-safe:animate-spin" size={16} />
          ) : (
            <Sparkles size={16} />
          )}
          {busy
            ? "Reading notes…"
            : failed
              ? "Retry suggestions"
              : "Assist with Gemini"}{" "}
          {!busy && <kbd>Ctrl + Enter</kbd>}
        </button>
        <small role="status">
          {failed
            ? "Suggestions unavailable. Save manually or retry."
            : busy
              ? "You can still save manually."
              : "Optional · Use fictional notes only"}
        </small>
      </div>
    );
  const proposed =
    result?.proposed && result.proposed > now ? result.proposed : "";
  const conflict = Boolean(
    draft.follow && proposed && draft.follow !== proposed,
  );
  const useTime = Boolean(
    proposed &&
    (choice?.original === draft.follow ? choice.use : !draft.follow),
  );
  const when = (time: string) => displayTime(time, now.slice(0, 10)) + " IST";
  const hasFields = Boolean(
    review.summary.trim() || review.interest || review.action.trim(),
  );
  return (
    <div
      className="assistPanel"
      ref={panel}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
    >
      <div className="assistLine">
        <strong role="status">
          <Sparkles size={16} />
          {review.source === "gemini"
            ? "Gemini"
            : "Local preview · Gemini key missing"}{" "}
          · {draft.review ? "Applied to draft" : "Review suggestions"}
        </strong>
        <button
          type="button"
          onClick={() => {
            setResult(undefined);
            if (draft.review) update({ ...draft, review: undefined });
          }}
        >
          {draft.review ? "Remove review" : "Dismiss"}
        </button>
      </div>
      <div className="assistFields">
        <label>
          One-line summary
          <input
            maxLength={200}
            placeholder="No clear summary"
            value={review.summary}
            onChange={(e) => edit({ summary: e.target.value })}
          />
        </label>
        <label>
          Interest
          <select
            value={review.interest}
            onChange={(e) =>
              edit({ interest: e.target.value as Review["interest"] })
            }
          >
            <option value="">Keep current</option>
            {["Hot", "Warm", "Cold"].map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </label>
      </div>
      {result?.evidence && initialInterest === review.interest && (
        <small>
          Why {initialInterest}? “{result.evidence}”
        </small>
      )}
      <label>
        Next action
        <input
          maxLength={180}
          placeholder="No agreed next step found"
          value={review.action}
          onChange={(e) => edit({ action: e.target.value })}
        />
      </label>

      {!draft.review && proposed && proposed !== draft.follow && (
        <div className={conflict ? "assistConflict" : ""}>
          {conflict && (
            <p role="status">The suggested time differs from your follow-up.</p>
          )}
          <label>
            Callback on apply
            <select
              value={useTime ? "suggested" : "current"}
              onChange={(e) =>
                setChoice({
                  original: draft.follow,
                  use: e.target.value === "suggested",
                })
              }
            >
              <option value="current">
                {draft.follow
                  ? "Keep · " + when(draft.follow)
                  : "Leave unscheduled"}
              </option>
              <option value="suggested">Use · {when(proposed)}</option>
            </select>
          </label>
        </div>
      )}
      {draft.review ? (
        <small>
          {draft.follow ? "Follow-up · " + when(draft.follow) + ". " : ""}Edit
          the follow-up above. Removing the review keeps the time.
        </small>
      ) : (
        <div className="assistLine assistFooter">
          <small>Only applied suggestions are saved.</small>
          <button
            type="button"
            className="applyReview"
            disabled={!hasFields && !useTime}
            onClick={() => {
              update({
                ...draft,
                review: hasFields ? review : undefined,
                follow: useTime ? proposed : draft.follow,
              });
              if (!hasFields) setResult(undefined);
            }}
          >
            Apply suggestions
          </button>
        </div>
      )}
    </div>
  );
}
