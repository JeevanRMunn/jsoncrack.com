**Overview**

This repo is a Next.js (v14) single-repo web app (frontend) for JSON Crack — an interactive JSON visualizer. The app is built with React, Next.js pages (in `src/pages/`), and client-side state using `zustand` stores under `src/store/` and `src/features/*/stores/`.

**Quick dev commands**

- `pnpm install` : install dependencies (project uses `pnpm`, `packageManager` is `pnpm@9.1.4`).
- `pnpm dev` : local dev server (Next.js) on `http://localhost:3000`.
- `pnpm build` / `pnpm start` : build and start production Next app. `postbuild` runs `next-sitemap`.
- `pnpm lint` / `pnpm lint:fix` : TypeScript + ESLint + Prettier checks and autofix.
- Docker: `docker compose build` and `docker compose up` (README: app available at `http://localhost:8888` when using docker-compose).

**Important files & folders**

- `package.json` — scripts, Node engine (>=18.x), and `pnpm` requirement.
- `Dockerfile`, `docker-compose.yml` — local containerized workflows.
- `src/pages/*` — Next.js routes; editor UI is `src/pages/editor.tsx`.
- `src/features/*` — UI pieces (Editor toolbar, modals, specialized views). Example: `src/features/modals/ModalController.tsx` centralizes modal rendering.
- `src/store/*` — global client state (Zustand). Examples: `useConfig.ts`, `useFile.ts`, `useJson.ts`.
- `src/lib/utils/*` — conversion & generation helpers (`jsonAdapter.ts`, `generateType.ts`, `json2go.js`).

**Architecture & data flow (concise)**

- Editor content is managed via `src/store/useFile.ts`. When contents change, `useFile.setContents` converts/validates and triggers a debounced update to `useJson` and `useGraph`.
- Visual graph state and layout live in feature-scoped stores like `src/features/editor/views/GraphView/stores/useGraph`.
- UI components dynamically import large modules (e.g., `ModalController`, `TextEditor`, `LiveEditor`) to reduce SSR payloads — keep changes compatible with `next/dynamic` usage.
- Conversions and codegen are handled in `src/lib/utils` (e.g., `generateType.ts` uses `json_typegen_wasm` for TS/other languages and `json2go.js` for Go).

**Patterns & conventions (what the agent should follow)**

- State: prefer updating/reading from `zustand` stores (use `useXxx.getState()` only where the project uses it; stores frequently use `persist` middleware — do not rename persistence keys). Example: `useConfig` uses `persist(..., { name: "config" })`.
- Debounce & side-effects: `useFile` debounces updates and writes session data to `sessionStorage`. Preserve this behavior when moving logic.
- Dynamic imports: large components are loaded client-side (`ssr: false`) — ensure code runs safely in browser-only contexts (guard window/document usage).
- Styling: `styled-components` + Mantine themes. Theme toggling is controlled in `src/pages/editor.tsx` via `useConfig` and Mantine color scheme.
- Analytics & errors: `nextjs-google-analytics` events are used (see `useFile.setFile`) and Sentry config files exist in root (`sentry.*.config.ts`). Keep telemetry calls intact unless intentionally modifying analytics.

**Editing guidance / PR tips**

- Small, focused PRs are preferable: the app has tightly-coupled stores and UI components.
- When changing state shapes, update all consumers: search for `useConfig`, `useFile`, `useJson`, and `useGraph` usages.
- Avoid breaking server/client boundaries. Many modules are client-only (Monaco editor, window/sessionStorage). If you introduce server-side code inside dynamic client components, guard with `typeof window !== 'undefined'`.
- Keep build args and environment variables unchanged. Notable envs: `NEXT_PUBLIC_NODE_LIMIT` (node limit), `NEXT_PUBLIC_DISABLE_EXTERNAL_MODE` (controls external banner), and others referenced in `src/pages/editor.tsx` and features.

**Examples (copyable patterns)**

- Persisted store example (follow existing naming):

  ```ts
  // src/store/useConfig.ts
  persist(..., { name: "config" })
  ```

- Triggering a graph update via store (follow `useFile` pattern):

  ```ts
  // setContents -> convert -> useGraph.getState().setLoading(true)
  ```

- Dev / prod commands to run locally:

  ```sh
  pnpm install
  pnpm dev
  pnpm build
  pnpm start
  pnpm lint
  docker compose up
  ```

**What the agent should NOT assume**

- There are no unit tests in the repo (no `jest` or test runners visible). Do not add test changes without a PR discussion.
- Do not change persisted store key names or the `sessionStorage` keys (`content`/`format`) unless coordinating with the maintainer.

**Where to look for more context**

- `src/pages/editor.tsx` — the main editor wiring (themes, QueryClient, dynamic imports).
- `src/store/useFile.ts` — how editor contents flow into JSON + graph updates.
- `src/lib/utils/*` — format conversion and type generation utilities.
- `README.md` — local docker and pnpm instructions.

If anything here is unclear or you want me to add examples for a specific subsystem (modals, conversions, or the graph layout stores), tell me which area and I will expand the instructions.
