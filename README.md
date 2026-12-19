# Finequs Call Workspace

Finequs Call Workspace helps a loan outreach caller decide who to call next, log the outcome, and follow up at the agreed time. The demo seeds 36 fictional leads. Saved calls and reviewed suggestions are stored in PostgreSQL.

## Recruiter demo

Hosted access is pending deployment. The submission will include the demo URL and a six-digit **Workspace PIN** shared privately. For a local review, use the [setup instructions](#local-development) to generate your own PIN.

1. Sign in and open **Today’s queue**. Overdue callbacks appear first, and each row explains why the lead is in the queue.
2. Pick an eligible lead, choose **Call back**, and enter the fictional note below.
3. Select **Assist with Gemini**, review the suggested fields and callback time, then select **Apply suggestions**.
4. Refresh before saving to check that the draft returns in the same tab. Select **Save & next** and find the saved call under **All leads → Call history**. The future callback stays out of the active queue until it is due.

> Ready to apply. Call back tomorrow at 11 AM.

Use fictional notes only. You can also set the callback time and save manually.

## Demo limitations

- The demo uses one shared PIN and a single workspace. On Vercel, repeated incorrect PIN attempts temporarily limit the source IP. Reviewers on the same network can share that limit.
- Drafts use unencrypted browser storage for the current tab. Closing the tab may remove them. Sign-out clears drafts, and a conflicting call history makes a recovered draft read-only.
- Gemini suggestions require review. Callback extraction handles explicit today or tomorrow times in IST, and callers can edit the time manually.
- Queue timing uses demo retry rules. Business hours, attempt caps, and background reminders are outside this assessment.

## Who to call next

The workspace recalculates the queue on each save, each minute and when the tab becomes visible. All timestamps use IST to minute precision. Each lead has a unique numeric ID and newest-first call history.

1. Exclude opted-out and not-interested leads even if a callback is overdue.
2. Honour explicit follow-ups. Hide future appointments until their scheduled minute. Put missed appointments first, oldest first, then callbacks due this minute.
3. Without a scheduled follow-up, wait four hours after no answer or 24 hours after an answered call. These are demo assumptions chosen to limit repeated contact.
4. Rank eligible unscheduled leads by hot, warm, new, retry, then cold or unrated. A no-answer retry stays in the retry group even if a previous call suggested high interest.
5. For equal priorities and appointments, favour the longest wait since the last attempt (creation time for untouched leads), then earlier creation, then smaller ID.

Each row explains its position or when the lead becomes available. Save & next prefers the highest ranked remaining lead matching the current filter, then falls back to the whole queue. All leads retains excluded records for review. Ranking uses the saved interest level. Generating suggestions alone has no effect on the queue.

The API checks contact eligibility and follow-up times using the server clock. The workspace uses the device clock after initial rendering.

## Review a call

Choose **Call back** and enter these fictional notes.

> Ready to apply. Call back tomorrow at 11 AM.

Select **Assist with Gemini** or press Ctrl + Enter (Cmd + Enter on Mac) in the notes. Check the evidence, edit the fields and select **Apply suggestions**. An empty follow-up uses the proposed time by default. An existing time stays selected unless you explicitly replace it. Removing the review keeps the applied time. Save and open the lead under All leads to compare the original notes and review in Call history. Changing notes or outcome clears the review. Check the follow-up separately.

Set GEMINI_API_KEY in .env.local and restart the server for Gemini 3.1 Flash-Lite. Only the outcome and the notes you enter go to Gemini on request. Use fictional data only. Without a key the server labels its English rule-based preview and sends nothing externally. A failed live request never switches to preview. Retry or save manually.

Suggestions are limited to Answered and Call back. The server requires excerpts from the notes for summary, next step and interest evidence. Matching text cannot guarantee a correct interpretation. Only explicit today/tomorrow callback times with AM or PM are resolved automatically in IST. Review all fields before saving.

## Local development

Use Node.js 22.14 or newer in the Node 22 series and npm. From the project root, run

```sh
npm ci
node -e "const c=require('node:crypto');require('node:fs').writeFileSync('.env.local','APP_PIN='+c.randomInt(100000,1000000)+'\nSESSION_SECRET='+c.randomBytes(32).toString('hex')+'\n',{flag:'wx'})"
npm run dev -- --hostname 127.0.0.1
```

Open [the local workspace](http://127.0.0.1:3000). Open `.env.local` in your editor and enter the six digits after `APP_PIN=` on the sign-in screen. The setup command creates this file once and refuses to overwrite it. If it already exists, ensure APP_PIN is six digits and SESSION_SECRET is a random secret of at least 32 characters. Keep these values server-side and out of Git. Use fictional leads only.

## Access control

The server checks the session before rendering the workspace and on every lead read and write. POST /api/session verifies the PIN, rotates a random session token and sets an HttpOnly, SameSite=Strict cookie for eight hours. Secure is enabled outside local HTTP. Use HTTPS for hosting. The database stores only keyed token digests and expiry times. Changing either secret invalidates existing sessions after server restart. DELETE /api/session revokes the current token. Writes require a matching Origin.

Five incorrect six-digit PIN attempts from the same source in five minutes trigger a temporary lockout for that source. Vercel supplies the source IP, and the database stores a keyed digest of it. Local hosting or requests without a valid Vercel source address use a shared fallback limit. A successful login clears only that source’s failures. Sessions expire after eight hours regardless of activity. Unlocking the same tab preserves drafts in memory. Explicit sign-out clears the workspace across open tabs. Share the PIN privately with reviewers. Never share SESSION_SECRET.

## Database and API

With DATABASE_URL unset, the first request initializes an embedded PostgreSQL database (PGlite) in the Git-ignored .finequs-data directory. Start only one server per directory. Stop the preview before switching to development mode or vice versa. The first load can take several seconds. Restart the server if initialization fails.

To use a hosted database, set DATABASE_URL in .env.local to a PostgreSQL connection string for a dedicated demo database, then restart the server. For Supabase use a server connection with TLS and permission to create the finequs schema and its tables. Keep that schema out of the public API. The hosted path uses node-postgres. The local production build was tested against Supabase, including a saved call that survived a restart. Vercel still needs its own smoke test. Changing databases does not transfer existing local records. Vercel requires DATABASE_URL.

The initial migration in src/server/migrations.ts runs inside a transaction with an advisory lock. It seeds the two tables only when the leads table is empty. The records contain fictional names and masked numbers only. The application assumes a single caller and fetches the complete history on load and after saves.

- GET /api/leads returns current leads with newest-first history.
- POST /api/leads accepts leadId, version (history length), outcome, notes and follow (an IST minute in YYYY-MM-DDTHH:mm format or an empty string). The server sets the call timestamp.
- The server locks the selected lead, verifies its version and eligibility, inserts the log and updates the lead in one transaction. An identical retry succeeds without duplicating a call. A conflicting update returns HTTP 409. Other tabs need a refresh to see changes.
- To verify storage, schedule a future callback with a note. Save, reload, then find the record under All leads. The lead stays out of the queue until the scheduled time.

Tests use a separate temporary database. They exercise rollback, concurrent retries, validation and reopening a database on disk.

## Deployment checks

Use a dedicated fictional-data database and a verified TLS connection with sslmode=verify-full. Configure APP_PIN, SESSION_SECRET, GEMINI_API_KEY and DATABASE_URL as private server variables. If the URL uses `sslrootcert`, make the CA file available at the referenced path on the deployment host. Run `npm run preflight` with the intended environment. It checks configuration and queries database privileges without creating records. The first app connection creates the private schema and seeds demo data. Confirm HTTPS, secure cookies, sign-out, a test call across a restart and Gemini on staging before sharing access. Restrict access to reviewers. The shared Gemini allowance is 10 attempts per rolling minute. Configure provider quotas separately.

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

OpenAI Codex helped plan the implementation and build the Next.js project, dashboard, synthetic data, priority engine, PostgreSQL backend, authentication, Gemini integration, tests, styling, tooling and documentation.
