# Finequs Call Workspace

Phase 1 provides the Next.js App Router foundation and a preview screen. The call queue, authentication, persistence and Gemini integration are still pending.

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

OpenAI Codex helped plan the implementation and scaffold the Next.js project, styling, tooling and documentation.
