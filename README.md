# Finequs Call Workspace

Phase 3 ranks 36 fictional leads against the current Indian time. Refreshing regenerates all records and discards edits. Authentication, database storage and Gemini integration are pending.

## Who to call next

The workspace recalculates the queue on each save, each minute and when the tab becomes visible. All timestamps use IST to minute precision. Each lead has a unique numeric ID and newest-first call history.

1. Exclude opted-out and not-interested leads even if a callback is overdue.
2. Honour explicit follow-ups. Hide future appointments until their scheduled minute. Put missed appointments first, oldest first, then callbacks due this minute.
3. Without a scheduled follow-up, wait four hours after no answer or 24 hours after an answered call. These are demo assumptions chosen to limit repeated contact.
4. Rank eligible unscheduled leads by hot, warm, new, retry, then cold or unrated. A no-answer retry stays in the retry group even if a previous call suggested high interest.
5. For equal priorities and appointments, favour the longest wait since the last attempt (creation time for untouched leads), then earlier creation, then smaller ID.

Each row explains its position or when the lead becomes available. Save & next prefers the highest ranked remaining lead matching the current filter, then falls back to the whole queue. All leads retains excluded records for review. Ranking uses no AI, loan size or acquisition source.

### Try the clock

On a fresh load, look for Aarav Sharma among overdue callbacks. Find Tara Kapoor in All leads. Her callback is scheduled two clock minutes ahead. Leave the page open and she will join the queue when due. The next minute she moves into overdue callbacks.

The demo relies on the device clock after initial server rendering and does not enforce business hours, daily attempt limits or background notifications. The frontend rules need server enforcement before real use.

## Local development

Use Node.js 22.14 or newer in the Node 22 series and npm. From the project root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The preview needs no credentials. Future server integrations will use the names in `.env.example`. Store local values in `.env.local` and keep that file out of Git. Use fictional lead data only.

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

OpenAI Codex helped plan the implementation and build the Next.js project, dashboard, synthetic data, priority engine, tests, styling, tooling and documentation.
