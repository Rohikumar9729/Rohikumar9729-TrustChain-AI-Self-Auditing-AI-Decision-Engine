# Project guidance

This is a React 19 application using TanStack Start, JavaScript/JSX, and Cloudflare Workers. Keep changes focused, preserve existing patterns, and update directly related documentation.

## Runtime and data

- `src/routes/` contains file-based routes; `src/routes/_authed/` is the signed-in workspace.
- `src/lib/server-fns.js` and `src/lib/server-fns-learning.js` own server-side workflows.
- `src/lib/database.server.js` is the D1 storage adapter. Add schema changes as new SQL files in `migrations/`; never edit an already-applied migration.
- `wrangler.jsonc` binds the D1 database as `DB` and uses `src/server.js` as the Worker entry.
- `src/lib/auth-middleware.js` validates the signed session cookie. Local Vite development uses a local user when `APP_PASSWORD` is absent; production requires `APP_PASSWORD` and `SESSION_SECRET`.
- Secrets are server-only Cloudflare bindings. Never put secrets in `VITE_*` variables or return them to the browser.
- Extraction can call OpenAI when `OPENAI_API_KEY` is configured; the deterministic parser is the offline fallback.

## Security

- Every server function is a public HTTP entry point. Validate request data with zod and add `requireUser` before data access or mutations.
- Never trust IDs or access policy records without server-side checks.
- Do not log, return, or forward request headers.
- Keep personal data and secrets out of client bundles and shared caches.

## Development

- Use `npm run dev` for local development; it applies D1 migrations locally first.
- Run `npm run lint` after code changes and the smallest relevant test or build.
- Write JavaScript/JSX only. `src/routeTree.gen.ts` is generated; never edit it.
- `npm run build` creates deployment output under `dist/`; do not commit generated output.
