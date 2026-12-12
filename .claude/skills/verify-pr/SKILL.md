# Skill: verify-pr

Run the same checks as CI Job 1 (`Test & Build`) before opening or updating a PR.

## When to use

After implementing a scoped change, and again if CI fails on the PR.

## Commands (exact CI alignment)

From the repo root:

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

## Do not run in Steve PRs (skipped in CI for now)

- `npm run lint` — no ESLint config yet (TODO in `.github/workflows/pr-check.yml`)
- `npx tsc --noEmit` — standalone typecheck fails on existing `*.test.ts` issues; `next build` already typechecks app sources

## Pass / fail

- All three commands above must exit 0.
- If vitest or `npm run build` fails, fix within **allowed** paths only. Do not “fix” by editing forbidden/infra files.
- Paste a short summary of results into the PR notes for `@Mtsumi`.
