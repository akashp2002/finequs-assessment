"use client";
import { useState } from "react";
import {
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
  NotebookPen,
  ArrowLeft,
  Check,
  ChevronDown,
} from "lucide-react";
import { blocked, displayTime, seed, outcomes, type Lead } from "@/lib/demo";
import { Badge } from "@/components/ui/badge";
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
export default function Workspace({ day }: { day: string }) {
  const [leads, setLeads] = useState(() => seed(day));
  const [id, select] = useState(0);
  const [query, search] = useState("");
  const [view, filter] = useState(0);
  const [status, setStatus] = useState("");
  const [history, showHistory] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [message, notify] = useState("");
  const now = day + "T11:30";
  const today = (l: Lead) =>
    l.history.filter((h) => h.at.startsWith(day)).length;
  const eligible = (l: Lead) =>
    !blocked(l) && (l.follow ? l.follow <= now : !today(l));
  const overdue = (l: Lead) => eligible(l) && !!l.follow && l.follow < now;
  const queue = leads.filter(eligible);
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
  function open(i: number) {
    select(i);
    showHistory(false);
    setMobile(true);
    notify("");
  }
  function changeView(i: number) {
    filter(i);
    setStatus("");
    search("");
    select(-1);
    showHistory(false);
    setMobile(false);
    notify("");
  }
  function save(d: Draft) {
    if (!lead || blocked(lead) || !d.outcome) return;
    const entry = { ...d, outcome: d.outcome, at: now };
    const updated = {
      ...lead,
      status: d.outcome,
      follow: d.follow,
      history: [entry, ...lead.history],
      interest: lead.interest === "New" ? "Unrated" : lead.interest,
    };
    setLeads(leads.map((l) => (l.id === lead.id ? updated : l)));
    setDrafts({ ...drafts, [lead.id]: empty });
    const next =
      shown.find((l) => l !== lead && eligible(l)) ??
      queue.find((l) => l !== lead);
    if (!next || !shown.includes(next)) changeView(0);
    select(next?.id ?? -1);
    setMobile(!!next);
    notify("Call logged for " + lead.name);
  }
  function reason(l: Lead) {
    if (blocked(l)) return "Do not contact";
    if (overdue(l)) {
      const mins = (Date.parse(now + "Z") - Date.parse(l.follow + "Z")) / 60000;
      return (
        "Overdue by " +
        (mins >= 60 ? Math.floor(mins / 60) + "h " : "") +
        (mins % 60 ? (mins % 60) + "m" : "")
      );
    }
    if (l.follow)
      return l.follow === now ? "Callback due now" : displayTime(l.follow, day);
    return today(l)
      ? "Contacted today"
      : l.status === "New"
        ? "First contact"
        : l.status === "No answer"
          ? "Retry · No answer"
          : l.interest === "Hot"
            ? "High interest"
            : "Follow up";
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
          <span className="clock">
            11:30 AM IST <em>Demo</em>
          </span>
          <span className="user">AK</span>
        </div>
      </header>
      <main className="wrap">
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
          <p role="status" className="notice">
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
                    placeholder="Search leads..."
                    aria-label="Search leads"
                    value={query}
                    onChange={(e) => {
                      search(e.target.value);
                      select(-1);
                      showHistory(false);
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
                      showHistory(false);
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
                <button
                  key={l.id}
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
              ))}
              {!shown.length && (
                <div className="p-6">
                  No matching leads.{" "}
                  <button className="link" onClick={() => changeView(4)}>
                    View all leads
                  </button>
                </div>
              )}
            </div>
          </section>
          <section className="detail panel">
            <button className="back link" onClick={() => setMobile(false)}>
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
                  {overdue(lead) && (
                    <span className="deadline">
                      <Clock3 size={15} />
                      {reason(lead)}
                    </span>
                  )}
                </div>
                <dl>
                  {[
                    ["Loan amount", lead.amount],
                    ["Source", lead.source],
                    ["Status", lead.status],
                    ["Follow-up", displayTime(lead.follow, day)],
                  ].map(([key, v]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd
                        className={
                          key === "Follow-up" && overdue(lead) ? "late" : ""
                        }
                      >
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                {lead.history[0]?.notes && (
                  <p className="last">
                    <strong>
                      Last note · {displayTime(lead.history[0].at, day)}
                    </strong>{" "}
                    {lead.history[0].notes}
                  </p>
                )}
                <div className="tabs">
                  <button
                    aria-pressed={!history}
                    onClick={() => showHistory(false)}
                  >
                    <NotebookPen size={16} />
                    Log call
                  </button>
                  <button
                    aria-pressed={history}
                    onClick={() => showHistory(true)}
                  >
                    <History size={17} />
                    Call history ({lead.history.length})
                  </button>
                </div>
                {history ? (
                  <div className="timeline">
                    {lead.history.map((h, i) => (
                      <article key={i}>
                        <strong>{h.outcome}</strong> · {displayTime(h.at, day)}
                        <p>{h.notes}</p>
                        {h.follow && (
                          <small>Callback · {displayTime(h.follow, day)}</small>
                        )}
                      </article>
                    ))}
                    {!lead.history.length && "No calls logged yet."}
                  </div>
                ) : blocked(lead) ? (
                  <p className="late py-6">Do not contact · {lead.status}</p>
                ) : (
                  <CallForm
                    key={lead.id}
                    draft={drafts[lead.id] ?? empty}
                    update={(d) => setDrafts({ ...drafts, [lead.id]: d })}
                    now={now}
                    save={save}
                  />
                )}
              </>
            ) : (
              <p className="py-8">Select a lead to see their details.</p>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
