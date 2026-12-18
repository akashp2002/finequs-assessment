# Finequs Call Workspace

Phase 2 provides an interactive call workspace with 36 fictional leads. The clock is fixed at 11:30 AM IST on the current Indian date. Refreshing resets all edits. Priority ordering is illustrative. Authentication, persistence and Gemini integration are pending.

## Local development

Use Node.js 22.14 or newer in the Node 22 series and npm. From the project root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The preview needs no credentials. Future server integrations will use the names in `.env.example`. Store local values in `.env.local` and keep that file out of Git. Use fictional lead data only.

## Checks

```sh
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

OpenAI Codex helped plan the implementation and build the Next.js project, dashboard, synthetic data, styling, tooling and documentation.
