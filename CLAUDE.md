# CLAUDE.md - Montreal Living web (`surecap_web`)

Guidance for Claude Code (and other AI assistants) working in this repo.
Audience: non-technical cofounder (Steve) making **onboarding, public listings, and admin applications UI** improvements via PRs.

Repo folder/GitHub name `surecap_web` is a legacy internal name; the product is **Montreal Living**.

## Repo overview

Next.js 14 (App Router) frontend for **Montreal Living**.

| Surface | What it is | Who may change it via PR |
|---------|------------|--------------------------|
| Onboarding / apply / invite / consent / selfie / janitor review | Applicant + janitor flows | Steve OK |
| Public listings | `/listings`, `/listings/[area]` | Steve OK |
| Admin applications / buildings / listings QR / team / account | Core admin UI | Steve OK |
| Maintenance | Tickets, visit tokens, staff/settings | **@Mtsumi only** |
| Rental Insights | Market comps + scraper proxies | **@Mtsumi only** |
| Auth, package/lockfile, Next/Vercel config, this file, CI | Shared / infra | **@Mtsumi only** |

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
- Related UI under `src/app/admin/components/**` (applications diligence UI)
- Shared helpers that clearly serve apply/listings/applications (e.g. `src/lib/api.ts`, `applyValidation.ts`, `listingDisplay.ts`, `i18n.ts`, upload helpers)
- `src/components/**` when needed for public/admin chrome that is not maintenance/insights

### Editable but high-risk (read warnings below)

These files are **not** blocked by the CI boundary guard (so onboarding PRs can compile), but they contain maintenance / role-gating code:

- `src/lib/adminApi.ts`
- `src/app/admin/AdminShell.tsx`
- `src/lib/adminI18n.ts`

**Do not** change maintenance API helpers, maintenance nav items, maintenance role gating, or insights-related copy inside those files. If a change seems to require that, stop and ask `@Mtsumi`.

## Forbidden paths (CI Boundary Guard + CODEOWNERS)

Never edit these in a non-`@Mtsumi` PR. CI will fail the PR if they appear in the diff.

### Maintenance

- `src/app/admin/maintenance/**`
- `src/app/maintenance/**` (including `/maintenance/visit/*`)
- `src/app/admin/notifications/**`
- `src/app/admin/NotificationBell.tsx`
- Files matching `**/Maintenance*.tsx`
- `src/app/admin/maintenance/pickMaintenancePhotos.ts` (and any `pickMaintenancePhotos.ts`)
- `src/lib/maintenanceAdmin.ts`
- `src/lib/maintenanceFiles.ts`
- `src/lib/maintenanceTicketSections.ts`
- `src/lib/notificationHref.ts`
- Matching `*.test.ts` for the maintenance libs above

### Rental Insights

- `src/app/admin/insights/**`
- `src/app/api/insights/**`
- `src/lib/requireSuperAdmin.ts`
- `src/lib/compPhotoHosts.ts`

### Shared / infra

- `src/lib/adminAuth.ts`
- `next.config.*`
- `vercel.json` (if present)
- `package.json`
- `package-lock.json`
- `CLAUDE.md`
- `.claude/**`
- `.github/**`

## Hard rules

1. **Never touch maintenance pages/components/libs** listed above.
2. **Never touch Rental Insights** UI or `/api/insights` proxies.
3. **Never push to `main`.** Always open a PR into `main`.
4. **Never commit secrets** (`.env`, `.env.local`, tokens, API keys). Use `.env.local.example` as the template only.
5. **Never change** Next/Vercel config, `package.json` / lockfile, auth (`adminAuth.ts`), or CI/docs guardrails without `@Mtsumi`.
6. Keep PRs **small and focused** (one theme). Prefer copy/UI polish over architecture changes.
7. Before asking for review, run the verification commands below (same as CI Job 1).
8. **Every PR requires `@Mtsumi` review before merge.** Never merge a PR yourself (including your own).
9. SureCap is a customer, not the product name; never write "SureCap" in user-facing UI copy, emails, or docs, always use **Montreal Living**.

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

1. `scoped-change` — confirm the change stays in allowed paths
2. `verify-pr` — run the CI-aligned commands
3. `open-pr` — branch naming, PR body for `@Mtsumi`, Preview URL reminder

## Deploy / Preview

- Hosted on **Vercel**. Each PR gets a Preview deployment.
- Production uses the Vercel Production env (`NEXT_PUBLIC_API_URL`, scraper vars for Insights, etc.).
- After opening a PR, check the **Vercel Preview URL** in the PR checks before asking `@Mtsumi` to merge.
