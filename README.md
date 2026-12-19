# Finequs Call Workspace

[Open the live demo](https://finequs-assessment.vercel.app/) · [Run locally](#local-development) · [Ranking rules](#who-to-call-next)

Enter the six-digit **Workspace PIN** provided privately with the submission. The demo uses 36 fictional loan leads with masked phone numbers. Saved calls persist in the shared workspace. Use fictional notes only.

A telecaller can see who needs attention, read the last conversation, and log the next step on one screen. **Today’s queue** counts people available to call now. **All leads** includes future callbacks, people waiting for a retry, and closed records.

## Review the workflow

1. Open **Overdue** and select a lead. The row shows how late the callback is. If the list is empty, schedule a callback shortly ahead and let its due minute pass.
2. Choose **Call back** on an eligible lead. Enter the sample below, then select **Assist with Gemini** or press **Ctrl + Enter** in the notes.
3. Check the evidence for interest, edit the summary, and select **Apply suggestions**. Refresh in the same tab to verify that the draft returns. Check the follow-up time before saving.
4. Select **Save & next**. Find the lead in **All leads** and expand **Call history** to compare the original notes with the reviewed fields. The lead rejoins the queue at the scheduled minute.

> Ready to apply. Call back tomorrow at 11 AM.

**Check contact restrictions.** In **All leads**, inspect a **Not interested** or **Opted out** lead. Its history is visible and call logging is disabled. Saving **Not interested** cancels an existing callback.

**Check failure recovery.** On an eligible lead, choose **Answered** and enter fictional notes. In browser developer tools, switch the Network panel to Offline, then request assistance. The notes remain editable. Restore the connection and retry or save manually. Use **Discard draft** to finish without logging a call.

## Who to call next

The workspace recalculates the queue on each save, each minute and when the tab becomes visible. All timestamps use IST to minute precision. Each lead has a unique numeric ID and newest-first call history.

1. Exclude opted-out and not-interested leads even if a callback is overdue.
2. Honour explicit follow-ups. Hide future appointments until their scheduled minute. Put missed appointments first, oldest first, then callbacks due this minute.
3. Without a scheduled follow-up, wait four hours after no answer or 24 hours after an answered call. These are demo assumptions chosen to limit repeated contact.
4. Rank eligible unscheduled leads by hot, warm, new, retry, then cold or unrated. A no-answer retry stays in the retry group even if a previous call suggested high interest.
5. For equal priorities and appointments, favour the longest wait since the last attempt (creation time for untouched leads), then earlier creation, then smaller ID.

Each row explains its position or when the lead becomes available. Save & next prefers the highest ranked remaining lead matching the current filter, then falls back to the whole queue. All leads retains excluded records for review. Ranking uses the saved interest level. Generating suggestions alone has no effect on the queue.

The API checks contact eligibility and follow-up times using the server clock. The workspace uses the device clock after initial rendering.

**Example.** Tara asks at 10:00 AM for a call at 10:10 AM. Set the follow-up field to 10:10 AM IST. Even if Tara is marked Hot, she stays in All leads until 10:10, when she joins the active queue behind older missed appointments. At 10:11 she becomes overdue if the callback is still pending. Writing “in ten minutes” in the notes alone does not set a time.

## Architecture

```mermaid
flowchart LR
    UI["Next.js workspace"] -->|PIN and session| Session["/api/session"]
    UI -->|Read leads and save calls| Calls["/api/leads"]
    UI -->|Request suggestions| Assist["/api/assist"]
    Session --> DB[("PostgreSQL")]
    Calls --> DB
    Assist -->|Session and rate limit| DB
    Assist -->|Notes and outcome| Gemini["Gemini"]
```

- **Queue and storage.** The browser ranks the current records using the [priority rules](src/lib/priority.ts). The server checks eligibility again before saving. A transaction locks the lead, verifies the history version, adds the call, and updates the lead. Identical retries succeed once. Conflicting writes return HTTP 409.
- **AI review.** For Answered and Call back, the server sends only notes and outcome to Gemini 3.1 Flash-Lite on request. It checks structured output and requires matching excerpts for the summary, next step, and interest evidence. It resolves explicit today or tomorrow times with AM/PM in IST. A manual time takes precedence unless the caller replaces it. Edits to notes or outcome clear the review. The follow-up remains independently editable.
- **Failure handling.** Timeouts, invalid output, and quota errors leave manual entry available. Without an API key, the app labels its rule-based local preview. A failed live request never substitutes a preview. The workspace allows ten live attempts per rolling minute.
- **Access.** The server validates the PIN and checks sessions on protected routes. The session cookie is HttpOnly, SameSite=Strict, and Secure on HTTPS. Tokens expire after eight hours. The database stores keyed token digests. Writes require a matching origin. On Vercel, five incorrect PIN attempts within five minutes temporarily limit that source IP.

## Trade-offs and next improvements

- A shared PIN fits one caller. Reviewers share data and may share a rate limit on the same network. Local hosting uses a common fallback limit.
- Tab storage recovers drafts after refresh. It is unencrypted and closing the tab may discard it. Signing out clears drafts. A changed history makes a recovered draft read-only.
- Extracting phrases from notes limits invented details but can miss context. The caller reviews suggestions and enters ambiguous dates manually.
- Loading all histories keeps this small demo simple. Other tabs need a refresh after changes. For larger queues I would load history on demand and add a due-time reminder for callers working on another lead.

## Local development

Use Node.js 22.14 or newer in the Node 22 series and npm. From the project root, run

```sh
npm ci
node -e "const c=require('node:crypto');require('node:fs').writeFileSync('.env.local','APP_PIN='+c.randomInt(100000,1000000)+'\nSESSION_SECRET='+c.randomBytes(32).toString('hex')+'\n',{flag:'wx'})"
npm run dev -- --hostname 127.0.0.1
```

Open [the local workspace](http://127.0.0.1:3000). Open `.env.local` in your editor and enter the six digits after `APP_PIN=` on the sign-in screen. The setup command creates this file once and refuses to overwrite it. If it already exists, ensure APP_PIN is six digits and SESSION_SECRET is a random secret of at least 32 characters. Keep these values server-side and out of Git. Use fictional leads only.

### Environment and deployment

| Server variable  | Purpose                                         |
| ---------------- | ----------------------------------------------- |
| `APP_PIN`        | Six-digit workspace PIN                         |
| `SESSION_SECRET` | Random session secret of at least 32 characters |
| `GEMINI_API_KEY` | Enables live suggestions                        |
| `DATABASE_URL`   | PostgreSQL connection string for hosting        |

Local development defaults to PGlite in `.finequs-data` when the database URL is unset. Run one local server per data directory. The first database connection creates the private `finequs` schema and seeds the leads if empty. Switching databases starts a separate dataset.

For Vercel, set the four variables in the deployment environment. The Supabase connection uses verified TLS with `sslmode=verify-full&sslrootcert=supabase-ca.pem`. Next.js packages the public CA certificate with the server routes. Run `npm run preflight` against the intended environment to check configuration and schema creation privileges. Keep credentials out of Git and the browser bundle.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

Run `npm run format` to apply Prettier. Use `npm start` after a production build to preview it locally.

Tests use isolated databases and cover priority changes, duplicate saves, transaction rollback, draft recovery, access control, and simulated Gemini failures.

## AI assistance

OpenAI Codex helped plan the implementation and build the Next.js project, dashboard, synthetic data, priority engine, PostgreSQL backend, authentication, Gemini integration, tests, styling, tooling and documentation.
