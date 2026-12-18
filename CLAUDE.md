# CLAUDE.md - Montreal Living web (`surecap_web`)

Guidance for Claude Code (and other AI assistants) working in this repo.
Audience: non-technical cofounder (Steve) making onboarding, public listings, admin UI, maintenance, sign-in, and role improvements via PRs.

Repo folder/GitHub name `surecap_web` is a legacy internal name; the product is **Montreal Living**.

## Repo overview

Next.js 14 (App Router) frontend for **Montreal Living**.

| Surface | What it is | Who may change it via PR |
|---------|------------|--------------------------|
| Onboarding / apply / invite / consent / selfie / janitor review | Applicant + janitor flows | Steve OK |
| Public listings | `/listings`, `/listings/[area]` | Steve OK |
| Admin applications / buildings / listings QR / team / account | Core admin UI | Steve OK |
| Maintenance | Tickets, visit choices, worker calendar, staff/settings, notifications | Steve OK |
| Sign-in and roles | Login session, Team roles, nav gating | Steve OK |
| Rental Insights | Market comps + scraper proxies | **@Mtsumi only** |
| package/lockfile, Next/Vercel config, this file, CI | Shared / infra | **@Mtsumi only** |

Backend API lives in a separate repo: [surecap_dossier_search](https://github.com/Mtsumi/surecap_dossier_search) (legacy internal repo name).

## Allowed paths (Steve / Claude Code)

Prefer small PRs that only touch:

- `src/app/apply/**`
- `src/app/listings/**`
- `src/app/review/**`
- `src/app/privacy/**`, `src/app/support/**`, `src/app/page.tsx`
- `src/app/admin/applications/**`
- `src/app/admin/buildings/**`
- `src/app/admin/listings/**`
- `src/app/admin/team/**`
- `src/app/admin/account/**`
- `src/app/admin/login/**`, `forgot-password/**`, `reset-password/**`
- `src/app/admin/maintenance/**`, `src/app/maintenance/**`
- `src/app/admin/notifications/**`, `src/app/admin/NotificationBell.tsx`
- Related UI under `src/app/admin/components/**`
- Maintenance helpers: `src/lib/maintenanceAdmin.ts`, `maintenanceFiles.ts`, `maintenanceTicketSections.ts`, `notificationHref.ts`
- Sign-in: `src/lib/adminAuth.ts`
- Shared helpers (e.g. `src/lib/api.ts`, `adminApi.ts`, `applyValidation.ts`, `listingDisplay.ts`, `i18n.ts`, `adminI18n.ts`, upload helpers)
- `src/app/admin/AdminShell.tsx` for nav, roles, and maintenance entry points
- `src/components/**`

When changing maintenance, visits, calendar, sign-in, or roles, keep web, API, and mobile contracts aligned. Prefer additive fields over renaming or removing existing ones.

## Forbidden paths (CI Boundary Guard + CODEOWNERS)

Never edit these in a non-`@Mtsumi` PR. CI will fail the PR if they appear in the diff.

### Rental Insights

- `src/app/admin/insights/**`
- `src/app/api/insights/**`
- `src/lib/requireSuperAdmin.ts`
- `src/lib/compPhotoHosts.ts`

### Shared / infra

- `next.config.*`
- `vercel.json` (if present)
- `package.json`
- `package-lock.json`
- `CLAUDE.md`
- `.claude/**`
- `.github/**`

## Hard rules

1. **Never touch Rental Insights** UI or `/api/insights` proxies.
2. **Never push to `main`.** Always open a PR into `main`.
3. **Never commit secrets** (`.env`, `.env.local`, tokens, API keys). Use `.env.local.example` as the template only.
4. **Never change** Next/Vercel config, `package.json` / lockfile, or CI/docs guardrails without `@Mtsumi`.
5. Keep PRs **small and focused** (one theme). Prefer copy/UI polish over architecture changes.
6. Before asking for review, run the verification commands below (same as CI Job 1).
7. **Every PR requires `@Mtsumi` review before merge.** Never merge a PR yourself (including your own).
8. SureCap is a customer, not the product name; never write "SureCap" in user-facing UI copy, emails, or docs, always use **Montreal Living**.
9. Schema and API behavior live in the backend repo. If a web change needs a new table, column, visit choice, calendar, role, or extra email, update the API in a matching PR and say so in the summary.

## Local verification (matches CI)

```bash
npm ci
npx vitest run \
  --exclude src/lib/adminAuth.test.ts \
  --exclude src/lib/applyValidation.test.ts \
  --exclude src/lib/localePreference.test.ts
NEXT_PUBLIC_API_URL=https://example.invalid \
  NEXT_PUBLIC_SCRAPER_URL=https://example.invalid \
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=dummy \
  npm run build
```

Notes:

- **Lint** (`npm run lint`) is skipped in CI for now (no ESLint config yet). Do not add ESLint in a Steve PR.
- **Standalone** `npx tsc --noEmit` is skipped in CI for now; `next build` already typechecks app sources. Some `*.test.ts` files currently fail standalone `tsc`.
- Three stale unit test files are excluded in CI until a follow-up PR fixes them (see TODO in `.github/workflows/pr-check.yml`).

## Skills

Use the project skills under `.claude/skills/`:

1. `scoped-change` - confirm the change stays in allowed paths
2. `verify-pr` - run the CI-aligned commands
3. `open-pr` - branch naming, PR body for `@Mtsumi`, Preview URL reminder

## Deploy / Preview

- Hosted on **Vercel**. Each PR gets a Preview deployment.
- Production uses the Vercel Production env (`NEXT_PUBLIC_API_URL`, scraper vars for Insights, etc.).
- After opening a PR, check the **Vercel Preview URL** in the PR checks before asking `@Mtsumi` to merge.
