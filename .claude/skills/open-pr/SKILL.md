# Skill: open-pr

Open a small, reviewable PR for `@Mtsumi` after a scoped, verified change.

## When to use

After `scoped-change` and `verify-pr` succeed.

## Branch naming

Use a short prefix and topic, for example:

- `feat/apply-copy-clarity`
- `fix/listings-mobile-gap`
- `chore/admin-applications-label`

Never commit directly to `main`. Never force-push `main`.

## PR shape

1. One theme per PR (avoid mixing listings + apply + admin unless required).
2. Keep the diff small and easy to click-review.
3. Do not include forbidden paths (insights, package/lockfile, Next/Vercel config, guardrail docs/CI).

## PR body (plain English for @Mtsumi)

Include:

- **What changed** — 2–4 bullets a non-engineer can skim
- **Why** — the user-facing problem
- **How to check** — which screens / Preview paths to open
- **Verification** — note that `npm ci`, the CI vitest command (with the three stale-test excludes), and `npm run build` (with dummy public env) passed locally
- **Risk callouts** - if maintenance, visits, calendar, sign-in, roles, `adminApi.ts`, `AdminShell.tsx`, or `adminI18n.ts` were touched, say what changed and whether the API or mobile app also needs a matching PR

## Preview URL

After the PR is opened, wait for the **Vercel Preview** check, open that URL, and confirm the changed screens look right before asking `@Mtsumi` to merge.

## Review and merge

- **Every PR requires `@Mtsumi` review before merge.**
- **Never merge a PR yourself** (including your own). Ask `@Mtsumi` to review and merge.
- Do not push to `main`.