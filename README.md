# Montreal Living web (`surecap_web`)

Next.js 14 (App Router) frontend for **Montreal Living**: applicant onboarding, public listings, janitor review, and admin UI.

Repo folder/GitHub name `surecap_web` is a legacy internal name; the product is **Montreal Living**.

**Backend API:** [surecap_dossier_search](https://github.com/Mtsumi/surecap_dossier_search) (separate repo; legacy internal name)

AI-assisted contributors: start with [`CLAUDE.md`](./CLAUDE.md) (allowed vs forbidden paths, verification commands).

## Main routes

| Area | Paths |
|------|--------|
| Apply / onboarding | `/apply`, `/apply/invite/[token]`, `/apply/add-guarantor/[token]`, `/apply/credit-consent-sign/[token]`, `/apply/identity-selfie/[token]` |
| Public listings | `/listings`, `/listings/[area]` |
| Janitor review | `/review/[token]` |
| Admin (applications, buildings, listings QR, team, account) | `/admin`, `/admin/applications`, `/admin/applications/[id]`, `/admin/buildings`, `/admin/listings`, `/admin/team`, `/admin/account` |
| Admin auth | `/admin/login`, `/admin/forgot-password`, `/admin/reset-password` |
| Maintenance (restricted) | `/admin/maintenance/*`, `/maintenance/visit/[token]`, `/admin/notifications` |
| Rental Insights (restricted) | `/admin/insights/*`, `/api/insights/*` |
| Public info | `/privacy`, `/support` (`/` redirects to `/apply`) |

Optional apply deep-link: `/apply?building=1`.

## Setup

```bash
npm install
cp .env.local.example .env.local
# Set NEXT_PUBLIC_API_URL (and other vars as needed)

npm run dev
```

Open [http://localhost:3000/apply](http://localhost:3000/apply) or [http://localhost:3000/admin/login](http://localhost:3000/admin/login).

## Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| `dev` | `next dev -H 0.0.0.0` | Local dev server (reachable on LAN) |
| `build` | `next build` | Production build (also typechecks app sources) |
| `start` | `next start` | Serve a production build |
| `lint` | `next lint` | ESLint via Next (needs ESLint config; not enforced in CI yet) |
| `test` | `vitest run` | Unit tests (`src/**/*.test.ts`) |
| `test:watch` | `vitest` | Watch mode |

CI on PRs to `main` runs `npm ci`, `npm test`, and `npm run build` (see `.github/workflows/pr-check.yml`). A **Boundary Guard** job blocks non-`@Mtsumi` PRs that touch maintenance, insights, auth, or infra/guardrail files.

## Environment variables

| Variable | Client / server | Purpose |
|----------|-----------------|---------|
| `NEXT_PUBLIC_API_URL` | Client + build | Montreal Living API base URL (required for real use) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Client | Address autocomplete + listings map |
| `NEXT_PUBLIC_SCRAPER_URL` | Client | Link to scraper form from Insights UI |
| `SCRAPER_URL` | Server | Insights API proxy upstream |
| `SCRAPER_API_KEY` | Server | Insights scrape trigger (`/api/insights/run-all`) |
| `NGROK_FE_HOST` | Dev (Next config) | Exact ngrok hostname for `allowedDevOrigins` |
| `DEV_ALLOWED_ORIGINS` | Dev | Extra comma-separated allowed dev origins |

See `.env.local.example`. Never commit `.env` / `.env.local`.

For a CI-like local build without real backends:

```bash
NEXT_PUBLIC_API_URL=https://example.invalid \
  NEXT_PUBLIC_SCRAPER_URL=https://example.invalid \
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=dummy \
  npm run build
```

## Deploy (Vercel)

1. Import [Mtsumi/surecap_web](https://github.com/Mtsumi/surecap_web) on [Vercel](https://vercel.com).
2. Set Production (and Preview) env vars — at minimum `NEXT_PUBLIC_API_URL` pointing at the deployed API. Add scraper vars for Insights.
3. Add each Vercel URL (prod + preview host pattern as needed) to the backend `CORS_ORIGINS`.
4. **Pull requests** get a Vercel Preview deployment; use that URL to review UI before merge.
5. **Production** deploys from `main` after merge (with branch protection + CODEOWNERS review).

There is no `vercel.json` in-repo; project settings live in the Vercel dashboard.

## Language

Applicant and public surfaces use browser language (`fr` / `en`) with a manual toggle (no backend locale storage). Admin has its own locale context (`AdminLocaleContext`).

## Ownership

See [`.github/CODEOWNERS`](./.github/CODEOWNERS). Default owner: `@Mtsumi`. Maintenance, Insights, auth, and package/CI/docs guardrails require `@Mtsumi`.
