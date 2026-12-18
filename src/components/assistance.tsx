import { useEffect, useRef, useState } from "react";
import { NotebookPen } from "lucide-react";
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
          disabled={busy || !draft.notes.trim()}
          onClick={request}
        >
          <NotebookPen size={16} />
          {busy
            ? "Reading notes…"
            : failed
              ? "Retry suggestions"
              : "Suggest from notes"}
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
  const proposed = result?.proposed;
  return (
    <div className="assistPanel" ref={panel}>
      <div className="assistLine">
        <strong role="status">
          {review.source === "gemini"
            ? "Gemini"
            : "Local preview · Gemini key missing"}{" "}
          · {draft.review ? "Included on save" : "Review suggestions"}
        </strong>
        <button
          type="button"
          onClick={() => {
            setResult(undefined);
            if (draft.review) update({ ...draft, review: undefined });
          }}
        >
          {draft.review ? "Remove" : "Dismiss"}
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
      {result?.evidence && <small>Interest based on “{result.evidence}”</small>}
      <label>
        Next action
        <input
          maxLength={180}
          placeholder="No agreed next step found"
          value={review.action}
          onChange={(e) => edit({ action: e.target.value })}
        />
      </label>
      {proposed && proposed > now && (
        <div className="assistLine">
          <small>
            Suggested callback · {displayTime(proposed, now.slice(0, 10))} IST
          </small>
          {draft.follow === proposed ? (
            <strong>Time selected</strong>
          ) : (
            <button
              type="button"
              onClick={() => update({ ...draft, follow: proposed })}
            >
              {draft.follow ? "Replace follow-up" : "Use this time"}
            </button>
          )}
        </div>
      )}
      {!draft.review && (
        <div className="assistLine">
          <button
            type="button"
            disabled={
              !(
                review.summary.trim() ||
                review.interest ||
                review.action.trim()
              )
            }
            onClick={() => update({ ...draft, review })}
          >
            Include in call
          </button>
          <small>
            Save skips these fields until included. Follow-up is separate.
          </small>
        </div>
      )}
    </div>
  );
}
