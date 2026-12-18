"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  LogOut,
  Users,
  Clock3,
  Flame,
  PhoneCall,
  CalendarDays,
  Search,
  SlidersHorizontal,
  ListFilter,
  Phone,
  History,
  FilePenLine,
  ArrowLeft,
  Check,
  ChevronDown,
} from "lucide-react";
import { blocked, displayTime, outcomes, type Lead } from "@/lib/demo";
import { istMinute } from "@/lib/clock";
import { rankLeads } from "@/lib/priority";
import { Badge } from "@/components/ui/badge";
import { readDrafts, storeDrafts } from "@/lib/drafts";
import CallForm, { empty, type Draft } from "./call-form";
function Avatar({ lead }: { lead: Lead }) {
  return (
    <span className="avatar">{lead.name.split(" ").map((n) => n[0])}</span>
  );
}
function Tag({ lead }: { lead: Lead }) {
  const label = blocked(lead) ? lead.status : lead.interest;
  return (
    <Badge className={"tag " + label.toLowerCase()}>
      {label === "Hot" && <Flame size={13} />} {label}
    </Badge>
  );
}
export default function Workspace({
  initialNow,
  initialLeads,
  lock,
}: {
  initialNow: string;
  initialLeads: Lead[];
  lock: () => void;
}) {
  const [leads, setLeads] = useState(initialLeads);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const [restored] = useState(() => readDrafts(initialLeads));
  const [available, setAvailable] = useState(restored.available);
  const [drafts, setDrafts] = useState(restored.entries);
  const recent = restored.entries[0];
  const [id, select] = useState(recent?.id ?? -1);
  const [query, search] = useState("");
  const [view, filter] = useState(
    recent &&
      !rankLeads(initialLeads, initialNow).queue.some((l) => l.id === recent.id)
      ? 4
      : 0,
  );
  const [status, setStatus] = useState("");

  const [mobile, setMobile] = useState(!!recent);

  const [message, notify] = useState(
    recent ? "Restored drafts in this tab · " + restored.entries.length : "",
  );
  const [now, setNow] = useState(initialNow);
  const day = now.slice(0, 10);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function sync() {
      clearTimeout(timer);
      const instant = new Date();
      setNow(istMinute(instant));
      timer = setTimeout(sync, 60000 - (instant.getTime() % 60000));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  const today = (l: Lead) =>
    l.history.filter((h) => h.at.startsWith(day)).length;
  const { queue, overdue, eligible, reason } = rankLeads(leads, now);
  const sets = [
    queue,
    queue.filter(overdue),
    queue.filter((l) => l.interest === "Hot"),
    leads.filter(today),
    leads,
  ];
  const labels = [
    "Today’s queue",
    "Overdue",
    "Hot leads",
    "Calls logged",
    "All leads",
  ];
  const shown = sets[view].filter(
    (l) =>
      (!status || status === l.status) &&
      (l.name + " " + l.phone + " " + l.source)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  const lead = shown.find((l) => l.id === id) ?? shown[0];
  const next =
    queue.find((l) => l !== lead && shown.includes(l)) ??
    queue.find((l) => l !== lead);
  const selectedRow = useRef<HTMLButtonElement>(null);
  const detail = useRef<HTMLElement>(null);
  const priorScroll = useRef(0);
  const draftFor = (l: Lead) =>
    drafts.find((item) => item.id === l.id)?.draft ?? empty;
  function changeDraft(l: Lead, d: Draft) {
    const entries = drafts.filter((item) => item.id !== l.id);
    if (d.outcome || d.notes || d.follow)
      entries.unshift({ id: l.id, version: l.history.length, draft: d });
    setAvailable(storeDrafts(entries));
    setDrafts(entries);
  }
  const stale =
    lead &&
    drafts.some(
      (item) => item.id === lead.id && item.version !== lead.history.length,
    );
  function hasDraft(l: Lead) {
    const d = draftFor(l);
    return !!(d.outcome || d.notes || d.follow);
  }
  function group(l: Lead) {
    if (view !== 0) return "";
    return overdue(l)
      ? "Overdue callbacks"
      : l.follow
        ? "Due now"
        : "Ready to call";
  }
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(timer);
  }, [message]);
  function focusLead() {
    requestAnimationFrame(() => {
      const row = selectedRow.current;
      if (row && row.offsetWidth) row.scrollIntoView({ block: "nearest" });
      if (detail.current) {
        detail.current.scrollTop = 0;
        if (window.matchMedia("(max-width: 880px)").matches)
          window.scrollTo(0, 0);
        detail.current.focus({ preventScroll: true });
      }
    });
  }
  function back() {
    setMobile(false);
    requestAnimationFrame(() => {
      window.scrollTo(0, priorScroll.current);
      selectedRow.current?.focus({ preventScroll: true });
    });
  }
  function open(i: number) {
    setError("");
    priorScroll.current = window.scrollY;
    select(i);
    focusLead();

    setMobile(true);
    notify("");
  }
  function changeView(i: number) {
    setError("");
    filter(i);
    setStatus("");
    search("");
    select(-1);

    setMobile(false);
    notify("");
  }
  async function logout() {
    if (saving) return;
    if (
      leads.some(hasDraft) &&
      !window.confirm("Sign out and discard unsaved drafts?")
    )
      return;
    setSaving(true);
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      storeDrafts([]);
      const channel = new BroadcastChannel("finequs-session");
      channel.postMessage("logout");
      channel.close();
      window.location.replace("/");
    } catch {
      notify("Sign out failed. Please retry.");
      setSaving(false);
    }
  }
  async function save(d: Draft) {
    if (stale || !lead || !eligible(lead) || !d.outcome || pending.current)
      return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...d,
          leadId: lead.id,
          version: lead.history.length,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 401) {
        lock();
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Save failed. Please retry.");
        return;
      }
      setLeads(result.leads);
    } catch {
      setError(
        "Couldn’t confirm the save. Your draft is here. Retry to confirm.",
      );
      return;
    } finally {
      pending.current = false;
      setSaving(false);
    }
    changeDraft(lead, empty);

    if (!next || !shown.includes(next)) changeView(0);
    select(next?.id ?? -1);
    setMobile(!!next);
    if (next) focusLead();
    else window.scrollTo(0, 0);
    notify("Call logged for " + lead.name);
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong className="brand">
            <i />
            Finequs
          </strong>
          <h1 className="nav">
            <PhoneCall size={17} />
            Call workspace
          </h1>
          <span className="date">
            <CalendarDays size={16} />
            {new Date(day).toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
          <span className="clock" title="Fictional demo leads">
            {displayTime(now, day).split(", ")[1]} IST <em>Demo</em>
          </span>
          <button
            type="button"
            className="signout"
            aria-label="Sign out"
            title="Sign out"
            disabled={saving}
            onClick={logout}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </header>
      <main className="wrap" inert={saving} aria-busy={saving}>
        <nav className="stats" aria-label="Lead views">
          {[ListFilter, Clock3, Flame, PhoneCall, Users].map((Icon, i) => (
            <button
              key={i}
              aria-pressed={view === i}
              onClick={() => changeView(i)}
            >
              <Icon size={16} />
              <span>{labels[i]}</span>
              <span className="compact-label">
                {["Queue", "Overdue", "Hot", "Logged", "All leads"][i]}
              </span>
              <b>
                {i === 3
                  ? leads.reduce((n, l) => n + today(l), 0)
                  : sets[i].length}
              </b>
            </button>
          ))}
        </nav>
        {message && (
          <p role="status" className="notice" key={message}>
            <Check size={16} />
            {message}
          </p>
        )}
        <div className={"panels " + (mobile ? "mobileDetail" : "")}>
          <section className="queue panel">
            <div className="tools">
              <div className="flex items-center gap-2">
                <h2>{view === 0 ? "Call queue" : labels[view]}</h2>
                <Badge>{shown.length}</Badge>
              </div>
              <div className="flex gap-2 mt-4">
                <label className="search">
                  <Search size={17} />
                  <input
                    type="search"
                    placeholder="Search leads"
                    title="Search by name, source or last four digits"
                    aria-label="Search leads"
                    value={query}
                    onChange={(e) => {
                      search(e.target.value);
                      select(-1);
                    }}
                  />
                </label>
                <label className={"filter " + (status ? "active" : "")}>
                  <SlidersHorizontal size={16} />
                  {status || "Filter"}
                  <ChevronDown size={13} />
                  <select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      select(-1);
                    }}
                  >
                    {["", "New", ...outcomes, "Opted out"].map((s) => (
                      <option key={s} value={s}>
                        {s || "All statuses"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="rows" key={JSON.stringify([view, status, query])}>
              {shown.map((l, index) => (
                <Fragment key={l.id}>
                  {group(l) &&
                    (!index || group(shown[index - 1]) !== group(l)) && (
                      <h3
                        className={"groupTitle " + (overdue(l) ? "urgent" : "")}
                      >
                        {group(l)}
                      </h3>
                    )}
                  <button
                    ref={lead === l ? selectedRow : undefined}
                    aria-pressed={lead === l}
                    onClick={() => open(l.id)}
                  >
                    <span className="rank">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="grow">
                      <span className="rowName">
                        <strong>{l.name}</strong>
                        <Tag lead={l} />
                        {hasDraft(l) && (
                          <span className="draft">
                            <FilePenLine size={13} />
                            Draft
                          </span>
                        )}
                      </span>
                      <small className={overdue(l) ? "late" : ""}>
                        {l.follow && <Clock3 size={13} />}
                        {reason(l)}
                      </small>
                    </span>
                    <span className="amount">
                      {l.amount}
                      <small>{l.source}</small>
                    </span>
                  </button>
                </Fragment>
              ))}
              {!shown.length && (
                <div className="p-6">
                  {query || status
                    ? "No matches in this view."
                    : view === 0
                      ? "You’re caught up. No calls are due."
                      : "No leads in this view."}{" "}
                  <button className="link" onClick={() => changeView(4)}>
                    View all leads
                  </button>
                </div>
              )}
            </div>
          </section>
          <section
            className="detail panel"
            ref={detail}
            tabIndex={-1}
            aria-label={lead?.name ?? "Lead details"}
          >
            <button className="back link" onClick={back}>
              <ArrowLeft size={16} /> Back to list
            </button>
            {lead ? (
              <>
                <div className="profile">
                  <Avatar lead={lead} />
                  <div>
                    <div className="rowName">
                      <h2>{lead.name}</h2>
                      <Tag lead={lead} />
                    </div>
                    <small>
                      <Phone size={14} />
                      {lead.phone}
                    </small>
                  </div>
                  <div className="loan">
                    <small>Loan amount</small>
                    <strong>{lead.amount}</strong>
                  </div>
                </div>
                <dl>
                  {[
                    ["Source", lead.source],
                    ["Status", lead.status],
                    [
                      overdue(lead)
                        ? "Callback · " + reason(lead)
                        : "Follow-up",
                      displayTime(lead.follow, day),
                    ],
                  ].map(([key, v]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd
                        className={
                          key.startsWith("Callback") && overdue(lead)
                            ? "late"
                            : ""
                        }
                      >
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                {lead.history.length > 0 && (
                  <div className="context" key={"history-" + lead.id}>
                    {lead.history[0].notes && (
                      <div className="last">
                        <strong>
                          Last note · {displayTime(lead.history[0].at, day)}
                        </strong>
                        <p>{lead.history[0].notes}</p>
                      </div>
                    )}
                    <details>
                      <summary>
                        <History size={15} />
                        Call history ({lead.history.length})
                        <ChevronDown size={15} />
                      </summary>
                      <div className="timeline">
                        {lead.history.map((h, i) => (
                          <article key={i}>
                            <strong>{h.outcome}</strong> ·{" "}
                            {displayTime(h.at, day)}
                            <p>{h.notes}</p>
                            {h.review && (
                              <div className="reviewHistory">
                                <strong>
                                  Reviewed ·{" "}
                                  {h.review.source === "preview"
                                    ? "Local preview"
                                    : "Gemini"}
                                  {h.review.interest &&
                                    " · " + h.review.interest}
                                </strong>
                                {h.review.summary && <p>{h.review.summary}</p>}
                                {h.review.action && (
                                  <p>Next step · {h.review.action}</p>
                                )}
                              </div>
                            )}
                            {h.follow && (
                              <small>
                                Callback · {displayTime(h.follow, day)}
                              </small>
                            )}
                          </article>
                        ))}
                      </div>
                    </details>
                  </div>
                )}
                {hasDraft(lead) && (
                  <div className="draftStatus">
                    <small role="status">
                      {available
                        ? "Draft saved in this tab"
                        : "Storage unavailable. Copy notes before refreshing."}
                    </small>
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Discard this unsaved call for " + lead.name + "?",
                          )
                        ) {
                          changeDraft(lead, empty);
                          setError("");
                          notify("Draft discarded");
                        }
                      }}
                    >
                      Discard draft
                    </button>
                  </div>
                )}
                {stale && (
                  <div className="warning">
                    <strong>
                      Call history changed. Check history before discarding this
                      draft.
                    </strong>
                    <p className="whitespace-pre-wrap break-all">
                      {[
                        draftFor(lead).outcome,
                        draftFor(lead).follow,
                        draftFor(lead).notes,
                        draftFor(lead).review?.summary,
                        draftFor(lead).review?.interest,
                        draftFor(lead).review?.action,
                      ]
                        .filter(Boolean)
                        .join("\n")}
                    </p>
                  </div>
                )}
                {blocked(lead) ? (
                  <p className="late py-6">Do not contact · {lead.status}</p>
                ) : stale ? null : !eligible(lead) ? (
                  <p className="py-6">
                    {reason(lead)} · Outside the current queue
                  </p>
                ) : (
                  <CallForm
                    lock={lock}
                    key={lead.id}
                    draft={draftFor(lead)}
                    nextName={next?.name}
                    update={(d) => {
                      select(lead.id);
                      changeDraft(lead, d);
                    }}
                    now={now}
                    saving={saving}
                    error={error}
                    save={save}
                  />
                )}
              </>
            ) : (
              <p className="py-8">
                {queue.length
                  ? "Choose a different filter to find a lead."
                  : "All caught up for now."}
              </p>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
