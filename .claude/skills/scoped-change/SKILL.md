# Skill: scoped-change

Confirm a proposed change stays inside the safe SureCap Web surface before editing files.

## When to use

Before starting any UI or copy change (onboarding, listings, admin applications, buildings, listings QR, team, account).

## Checklist

1. Restate the user goal in one sentence.
2. List the files you expect to touch.
3. Compare against **Allowed paths** and **Forbidden paths** in `CLAUDE.md`.
4. Abort (do not edit) if the change needs any of:
   - Maintenance routes/components/libs, `/admin/notifications`, or `notificationHref.ts`
   - Rental Insights UI or `/api/insights/*`
   - `adminAuth.ts`, `next.config.*`, `vercel.json`, `package.json`, `package-lock.json`
   - `CLAUDE.md`, `.claude/`, `.github/`
5. If you must edit `adminApi.ts`, `AdminShell.tsx`, or `adminI18n.ts`:
   - Only touch onboarding/admin-applications-related pieces
   - Do **not** change maintenance functions, maintenance nav, or role gating
   - Call that out explicitly in the PR summary
6. Prefer the smallest file set that achieves the goal.

## Output

Tell the user: in-scope / out-of-scope, the planned file list, and whether to proceed.
