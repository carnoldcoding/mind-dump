# Architecture

How the frontend is put together. For domain vocabulary (Review, Movement, Entry, etc.) see [`CONTEXT.md`](../CONTEXT.md).

## Stack

- **React 19** + **TypeScript**, built with **Vite 7**
- **Tailwind CSS v4**, configured CSS-first via `@theme` in `src/index.css` (not a `tailwind.config.js`) — defines the custom "nier" color palette (a NieR:Automata-inspired retro-terminal look, hence the naming)
- **react-router v7** for routing (`createBrowserRouter`, `RouterProvider`)
- **chart.js** / **react-chartjs-2** for the Body section's Movement and bodyweight charts, and the Finances report
- **zustand** holds the Review collection in `src/store/reviews.ts` — fetched once per page-session, read by every surface, invalidated when System writes. It sits *above* the backend seam, not inside it. Contexts (`BootSequenceContext`, `TrustedDeviceContext`) remain for ambient state never written from a page; the store is for domain data. See [ADR-0005](./adr/0005-zustand-store-for-reviews.md).
- **Vitest** (+ jsdom, `@testing-library/react`) is the test runner, added for `src/utils/animations.ts` and `src/hooks/usePanelReveal.ts`. Coverage is thin — most modules still have no tests.

## Commands

- `npm run dev` — Vite dev server (`--host`, so it's reachable on the LAN)
- `npm run build` — production build, **no typecheck**
- `npm run build-strict` — `tsc -b && vite build`, use this to actually catch type errors
- `npm run lint` — ESLint (flat config, `eslint.config.js`)
- `npm run preview` — serve the production build locally
- `npm run test` — Vitest (`vitest run`)
- `npm run migrate:dates` — one-time Review date migration to canonical ISO, dry-run by default; `-- --apply` performs it. Defaults to `date_completed`; `-- --field release_date` migrates the other one. Needs `--api <url>` or `POSTS_API_URI` — there is no default target. Point it at the tailnet hostname: reads are public, but `/api/posts/update_post` is gated. Both fields were applied against production on 2026-08-01 and the script is idempotent, so a re-run reports nothing to do

## Routing (`src/routes/index.tsx`)

All routes render inside `Layout`:

- `/` — Now (what's in progress, what's queued next, what was finished most recently)
- `/:category` — Review (category browse/filter page for `games`/`cinema`/`books`)
- `/:category/:slug` — ReviewDetail (single Review, full write-up)
- `/system` — System (tailnet-gated admin dashboard). On a phone, `?app=library|body|mind|finances` names the open app, so the back key returns to System home; the desktop ignores it
- `/journal` — placeholder (`UnderConstruction`), not linked from primary nav yet

## Access (`src/context/TrustedDeviceContext.tsx`)

There is no login, no password, no token and no session anywhere in this app. Access to `System` (Review authoring + Body tracking) and to every non-public API route is gated on **network identity**: the device has to be enrolled in the Tailscale tailnet. The SPA probes a tailnet-gated endpoint on mount and only renders the `system` nav item and route if that probe succeeds; the real boundary is nginx in front of the backend. See [ADR-0001](./adr/0001-tailnet-gated-system-access.md).

There's no per-feature permission model — a trusted device can do everything.

## Backend boundary

The API is a separate repo (`mind-dump-backend`, Express) — not covered by this repo's docs. The frontend only knows it as an HTTP boundary:

- Base URL comes from `src/config.ts` (`VITE_API_URI` env var, defaults to the production API)
- Confirmed endpoints in use: `GET /api/posts` (all Reviews, or filtered by `?slug=`), `GET /api/body?today=YYYY-MM-DD` (every Body record plus the computed summary), and one `POST /api/body/...` route for each write — the full list is `routes/public/body.js` in the backend
- Body's five collections each hold one kind of record, and the backend refuses a write with a field it does not name. The window never computes what is due, the weekly grid or the bodyweight average; they arrive in `summary` ([ADR-0013](./adr/0013-body-plan-replaces-goal.md))
- `ReviewDetail` also manages mods, audio tracks, and screenshots per Review — check that file directly for current endpoints rather than assuming, since this doc doesn't track them individually

## Known data-model drift

`src/types/index.ts` (`GamePost`/`CinemaPost`/`BookPost`) doesn't match what the app actually reads/writes at runtime — e.g. `status`, `creator`, and `imagePath` (vs. `image_path`) are used in `ReviewEditor`/`ReviewModal` but aren't in the shared types. Treat the types file as incomplete, not authoritative, until it's reconciled.

Dates were the exception and no longer are: both `date_completed` and `release_date` are canonical ISO (`YYYY-MM-DD`) as of issue #18, migrated in place. Anything reading a date written before then should still go through `toIsoDate` from `src/pages/System/components/ReviewEditor/migration.ts` rather than growing a second conversion, but nothing in the collection needs it today. The editor's Release Date control is a native `<input type="date">`, which only understands ISO — it used to render blank for US-format dates and clear them on the next save.

## Directory conventions

- `src/pages/<PageName>/index.tsx` — one folder per route, with page-specific components in a nested `components/` folder
- `src/components/common/` — generic form/UI primitives (TextField, Button, SelectField, etc.), used across pages. Nothing domain-shaped lives here
- `src/components/layout/` — site chrome (Navigation, Layout, background animations)
- `src/pages/System/components/` — one folder per System app, mounted by the registry in `Desktop.tsx` on a desktop and by `pages/System/index.tsx` on a phone: `Library/` (every Review: capture, facets, sorts, the stage moves; [ADR-0014](./adr/0014-library-holds-the-whole-lifecycle.md)), `ReviewEditor/` (the one editor, `ReviewModal`, that Library opens), `Body/`, `Mind/`, `Finances/`. Each app has a `Phone.tsx` (its phone screen) and a `statusLine.ts` (its line on System home). `src/components/phone/` holds the phone rule's parts (see `docs/chrome.md`, "Phone").
- `src/components/review/` — how a Review is drawn. `ReviewCard` is the single card used by every surface that shows Reviews; it takes a Review and the one caption that surface wants, and nothing else. A feature folder rather than a `common/` primitive because it knows the domain: it reads Review fields and links to a Review's own address
- `src/components/search/` — the Search modal and the hook holding its open state. A feature folder rather than a `common/` primitive: Search is one thing with one home, and its hook is meaningless away from it. `Layout` mounts the modal; the nav renders a tab that opens it. The hook is called from both, so its "did we push the history entry" flag is module-level — per-component refs meant the closer never knew the opener had pushed ([ADR-0003](./adr/0003-search-as-modal-now-as-front-page.md))
- `src/types/index.ts` — shared TypeScript types (see drift note above)
- `src/store/` — zustand stores for domain data (`reviews.ts`). Surfaces read through the exported hook and never fetch for themselves
- `src/utils/` — helpers and static data (genres lists, etc.)
- `src/styles/` — extra CSS beyond Tailwind utilities (`animations.css`, `custom.css`). `animations.css` no longer holds the motion primitives: they are GSAP timelines now ([ADR-0007](./adr/0007-gsap-timelines-own-motion.md)), and what remains here is the ambient infinite loops — the diagonal background lines and the loader spin — plus the `motion-off` rule that suppresses hover/focus transitions. Read [`docs/motion.md`](./motion.md) before touching anything that animates; it says which of the three mechanisms owns what.
- `src/utils/animations.ts` — the single motion seam. Three inputs, in precedence order: the runtime override (the `Ctrl+Alt+M` dev chord), then `prefers-reduced-motion`, then `VITE_DISABLE_ANIMATIONS` (set in `.env.local`, build-time, restart the dev server). When motion is off, a timeline is built as normal and set to `progress(1)` — the same declaration, resolved instantly — and the seam puts `motion-off` on the document element to suppress Response transitions. The boot sequence is a timeline like any other now, though whether the seam should silence it is still open; the ambient background and the loading spinner are not gated. See [`docs/motion.md`](./motion.md).
