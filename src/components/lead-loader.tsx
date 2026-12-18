"use client";
import { useState, useEffect } from "react";
import type { Lead } from "@/lib/demo";
import Workspace from "./workspace";
export default function LeadLoader({ initialNow }: { initialNow: string }) {
  const [leads, setLeads] = useState<Lead[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/leads", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setLeads(data.leads);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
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
  return <Workspace initialNow={initialNow} initialLeads={leads} />;
}
