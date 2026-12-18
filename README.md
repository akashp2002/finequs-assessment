# Finequs Call Workspace

Phase 4 stores 36 fictional leads and their call histories in PostgreSQL. Saved calls survive reloads and process restarts. Unsaved drafts stay in the current tab until reload. PIN authentication and Gemini integration are pending. Keep this version local.

## Who to call next

The workspace recalculates the queue on each save, each minute and when the tab becomes visible. All timestamps use IST to minute precision. Each lead has a unique numeric ID and newest-first call history.

1. Exclude opted-out and not-interested leads even if a callback is overdue.
2. Honour explicit follow-ups. Hide future appointments until their scheduled minute. Put missed appointments first, oldest first, then callbacks due this minute.
3. Without a scheduled follow-up, wait four hours after no answer or 24 hours after an answered call. These are demo assumptions chosen to limit repeated contact.
4. Rank eligible unscheduled leads by hot, warm, new, retry, then cold or unrated. A no-answer retry stays in the retry group even if a previous call suggested high interest.
5. For equal priorities and appointments, favour the longest wait since the last attempt (creation time for untouched leads), then earlier creation, then smaller ID.

Each row explains its position or when the lead becomes available. Save & next prefers the highest ranked remaining lead matching the current filter, then falls back to the whole queue. All leads retains excluded records for review. Ranking uses no AI, loan size or acquisition source.

### Try the clock

On the first database initialization, look for Aarav Sharma among overdue callbacks. Find Tara Kapoor in All leads. Her callback is scheduled two clock minutes ahead. Leave the page open and she will join the queue when due. The next minute she moves into overdue callbacks.

The demo relies on the device clock after initial server rendering and does not enforce business hours, daily attempt limits or background notifications. The API checks contact eligibility and follow-up times again using the server clock.

## Local development

Use Node.js 22.14 or newer in the Node 22 series and npm. From the project root, run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000). The preview needs no credentials. Future server integrations will use the names in `.env.example`. Store local values in `.env.local` and keep that file out of Git. Use fictional lead data only.

## Database and API

With DATABASE_URL unset, the first request initializes an embedded PostgreSQL database (PGlite) in the Git-ignored .finequs-data directory. Start only one server per directory. Stop the preview before switching to development mode or vice versa. The first load can take several seconds. Restart the server if initialization fails.

To use a hosted database, set DATABASE_URL in .env.local to a PostgreSQL connection string for a dedicated demo database, then restart the server. For Supabase use a server connection with TLS and permission to create the finequs schema and its tables. Keep that schema out of the public API. The hosted path uses node-postgres and requires separate deployment testing. Changing databases does not transfer existing local records. Vercel requires DATABASE_URL.

The initial migration in src/server/migrations.ts runs inside a transaction with an advisory lock. It seeds the two tables only when the leads table is empty. The records contain fictional names and masked numbers only. The application assumes a single caller and fetches the complete history on load and after saves.

- GET /api/leads returns current leads with newest-first history.
- POST /api/leads accepts leadId, version (history length), outcome, notes and follow (an IST minute in YYYY-MM-DDTHH:mm format or an empty string). The server sets the call timestamp.
- The server locks the selected lead, verifies its version and eligibility, inserts the log and updates the lead in one transaction. An identical retry succeeds without duplicating a call. A conflicting update returns HTTP 409. Other tabs need a refresh to see changes.
- To verify storage, schedule a future callback with a note. Save, reload, then find the record under All leads. The lead stays out of the queue until the scheduled time.

Tests use a separate temporary database. They exercise rollback, concurrent retries, validation and reopening a database on disk.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

Run `npm run format` to apply Prettier. Use `npm start` after a production build to preview it locally.

## Project layout

- `src/app` contains the page, root layout and Tailwind theme.
- `src/components/ui` contains reusable interface components.
- `src/lib` contains shared helpers.
- `components.json` configures shadcn component generation.

## AI assistance

OpenAI Codex helped plan the implementation and build the Next.js project, dashboard, synthetic data, priority engine, PostgreSQL backend, tests, styling, tooling and documentation.
