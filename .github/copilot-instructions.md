## Quick orientation for AI coding agents

This repo is a Next.js + TypeScript web app (JSON Crack). Use this file to get productive quickly.

- Runtime & package manager
  - Node >= 18 is required (see `package.json` "engines"). The repo prefers pnpm (see `packageManager`).
  - Dev server: `pnpm dev` (alias for `next dev`). Build: `pnpm build`. Start: `pnpm start`.
  - Lint/typecheck: `pnpm lint` runs `tsc`, `eslint src`, and `prettier --check src`.

- High-level architecture (what to open first)
  - Next.js pages live in `src/pages/` (conventional pages-based routing). Example: `src/pages/editor.tsx`.
  - App wrapper and providers: `src/pages/_app.tsx` — Mantine, styled-components theme, analytics, global styles.
  - Feature components grouped under `src/features/` (editor UI lives in `src/features/editor/`). Look for `views/` and `stores/` subfolders.
  - Global state uses Zustand stores in `src/store/` (e.g. `useJson.ts`, `useFile.ts`, `useModal.ts`). Stores are often composed — e.g. `useJson.setJson()` calls `useGraph.getState().setGraph(json)`.
  - Utilities and generators: `src/lib/utils/` (type generators, adapters, color-scheme manager). Helpful for format/convert logic.
  - Static data & examples: `src/data/` and `public/assets/`.

- Important patterns and conventions (project-specific)
  - State: prefer small focused Zustand stores (file-per-store). Stores expose get/set helpers and may call other stores directly (see `useJson.ts` calling `useGraph`).
  - Theme/color: Mantine is wired via a custom `smartColorSchemeManager` in `src/pages/_app.tsx`/`src/lib/utils/mantineColorScheme.ts` — theme decisions may be pathname-aware (editor uses dynamic theme).
  - Editor & graph: Monaco Editor is used (`@monaco-editor/react`) and the visualization uses Reaflow and custom graph stores under `features/editor/views/*/stores`.
  - Converters/tools: format/convert logic often lives in `src/lib/utils/*` and in `src/features/*` tool pages under `src/pages/converter/*`.

- Run / debug notes specific to this repo
  - Recommended local run: `pnpm install` then `pnpm dev` (serves at http://localhost:3000).
  - Docker: `docker compose build` and `docker compose up` are supported; defaults in README.md show local usage on port 8888.
  - Environment: set `NEXT_PUBLIC_NODE_LIMIT` in `.env` to adjust node processing limits used by the editor.

- Where to make changes and how to test them quickly
  - UI changes: update components under `src/features/` and test in the running dev server (`pnpm dev`).
  - New pages: add files under `src/pages/` to expose functionality via Next routing.
  - Shared logic: update `src/lib/utils/` and add unit tests (no test framework present currently; prefer small, manual verification via dev server).

- Quick code examples (copyable mental models)
  - Update global JSON state from anywhere:
    - `import useJson from 'src/store/useJson'; useJson.getState().setJson(jsonString);`
  - Read/modify graph store directly:
    - `import useGraph from 'src/features/editor/views/GraphView/stores/useGraph'; useGraph.getState().setGraph(jsonString)`

- Files to inspect when solving most tasks
  - `package.json` — scripts, deps, Node requirement
  - `README.md` — development and docker notes
  - `src/pages/_app.tsx` — providers and theme wiring
  - `src/features/editor/` — editor UI and graph code
  - `src/lib/utils/` — conversion and generator helpers
  - `src/store/` — Zustand stores (application state)

- Edge cases and verification hints
  - Many operations are performed client-side; changes to serialization/formatting should be tested with large JSON (watch `NEXT_PUBLIC_NODE_LIMIT`).
  - Linting includes `tsc` and `eslint` — run `pnpm lint` before opening a PR. Use `pnpm lint:fix` to auto-fix formatting and import sorting.

If anything above is unclear or you want more guidance (examples for particular areas like graph rendering, Monaco integration, or adding a new converter), tell me which section to expand. I'll iterate.
