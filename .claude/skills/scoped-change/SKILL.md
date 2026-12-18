# Skill: scoped-change

Confirm a proposed change stays inside the allowed Montreal Living web surface before editing files.

## When to use

Before starting any UI or copy change (onboarding, listings, admin, maintenance, sign-in, roles).

## Checklist

1. Restate the user goal in one sentence.
2. List the files you expect to touch.
3. Compare against **Allowed paths** and **Forbidden paths** in `CLAUDE.md`.
4. Abort (do not edit) if the change needs any of:
   - Rental Insights UI or `/api/insights/*`
   - `next.config.*`, `vercel.json`, `package.json`, `package-lock.json`
   - `CLAUDE.md`, `.claude/`, `.github/`
5. Maintenance, visit choices, worker calendar, notifications, `adminAuth.ts`, Team roles, and nav gating are allowed. Keep web/API/mobile contracts aligned.
6. Prefer the smallest file set that achieves the goal.

## Output

Tell the user: in-scope / out-of-scope, the planned file list, and whether to proceed.
