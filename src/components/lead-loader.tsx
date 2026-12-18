"use client";
import { useState, useEffect } from "react";
import type { Lead } from "@/lib/demo";
import { storeDrafts } from "@/lib/drafts";
import Login from "./login";
import Workspace from "./workspace";
export default function LeadLoader({
  initialNow,
  expires,
}: {
  initialNow: string;
  expires: number;
}) {
  const [until, setUntil] = useState(expires);
  useEffect(() => {
    const timeout = setTimeout(
      () => setUntil(0),
      Math.max(0, until - Date.now()),
    );
    const channel = new BroadcastChannel("finequs-session");
    channel.onmessage = () => {
      storeDrafts([]);
      window.location.replace("/");
    };
    const check = async () => {
      if (!until || document.hidden) return;
      try {
        const res = await fetch("/api/session", { cache: "no-store" });
        if (!res.ok) setUntil(0);
      } catch {
        setUntil(0);
      }
    };
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timeout);
      channel.close();
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [until]);

  const [leads, setLeads] = useState<Lead[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/leads", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) setUntil(0);
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setLeads(data.leads);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  if (!until && !leads) return <Login />;
  if (!leads)
    return (
      <main className="wrap py-12" role="status">
        {failed ? (
          <>
            Couldn’t load the call queue.{" "}
            <button className="link" onClick={() => window.location.reload()}>
              Try again
            </button>
          </>
        ) : (
          "Loading your call queue…"
        )}
      </main>
    );
  return (
    <>
      {!until && <Login onUnlock={setUntil} />}
      <div hidden={!until}>
        <Workspace
          initialNow={initialNow}
          initialLeads={leads}
          lock={() => setUntil(0)}
        />
      </div>
    </>
  );
}
