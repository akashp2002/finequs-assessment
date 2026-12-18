"use client";
import { useState, useRef, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, Eye, EyeOff } from "lucide-react";
import "./login.css";

export default function Login({
  onUnlock,
}: {
  onUnlock?: (expires: number) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !field.current) return;
    const pin = field.current.value;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (response.ok) {
        field.current.value = "";
        if (onUnlock) onUnlock(data.expires);
        else window.location.replace("/");
        return;
      }
      if (response.status === 429)
        setError(
          "Too many attempts. Try again in " + data.retryAfter + " seconds.",
        );
      else if (response.status === 401 || response.status === 400)
        setError("Incorrect PIN. Please try again.");
      else throw new Error();
    } catch {
      setError("Unable to sign in. Check your connection and try again.");
    }
    setBusy(false);
    field.current?.select();
  }
  return (
    <main className="login">
      <section aria-labelledby="login-title">
        <div className="mast">
          <strong className="brand">
            <i />
            Finequs
          </strong>
          <svg aria-hidden="true" viewBox="0 0 300 132" fill="none">
            {Array.from({ length: 19 }, (_, i) => (
              <path
                key={i}
                d={`M ${i * 9} 151 Q 132 ${130 - i * 5} 186 69 T 320 ${i * 8 - 80}`}
                stroke="currentColor"
              />
            ))}
          </svg>
        </div>
        <form method="post" onSubmit={submit}>
          <div>
            <h1 id="login-title">
              {onUnlock ? "Workspace locked" : "Call workspace"}
            </h1>
            <p>
              {onUnlock
                ? "Enter your PIN to continue where you left off."
                : "Enter your six-digit PIN to open the call queue."}
            </p>
          </div>
          <label htmlFor="pin">Workspace PIN</label>
          <div className="pin">
            <LockKeyhole size={18} />
            <input
              id="pin"
              ref={field}
              type={visible ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              maxLength={6}
              minLength={6}
              autoComplete="current-password"
              placeholder="••••••"
              readOnly={busy}
              aria-describedby={error ? "login-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide PIN" : "Show PIN"}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {error && (
            <p id="login-error" role="alert">
              {error}
            </p>
          )}
          <button className="enter" disabled={busy}>
            {busy ? "Checking PIN…" : onUnlock ? "Unlock workspace" : "Sign in"}
            <ArrowRight size={18} />
          </button>
        </form>
      </section>
    </main>
  );
}
