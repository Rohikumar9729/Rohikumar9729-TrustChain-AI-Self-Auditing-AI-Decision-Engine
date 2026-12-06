# TrustChain AI

An evidence-driven decision workspace. Each decision records its evidence, uncertainty, deterministic policy checks, explanation, and tamper-evident audit trail. The application runs on TanStack Start and Cloudflare Workers, with records stored in Cloudflare D1.

## Run locally

Requirements: Node.js 22 or newer and npm.

```bash
npm install
npm run dev
```

`npm run dev` applies the D1 migration locally before starting the Cloudflare Vite development server. The local database is kept under `.wrangler/state` and requires no cloud account. In development, the app signs in automatically; no password is needed.

The new database starts empty; existing hosted records are not imported automatically. Use **Cases → Sample case** to populate a demo workflow.

The deterministic evidence parser works out of the box. To enable LLM-assisted extraction, create `.dev.vars` in the project root and add:

```dotenv
OPENAI_API_KEY=your-openai-api-key
```

Without this key, extraction continues with the local deterministic parser and reports that it was used.

## Deploy to Cloudflare

1. Create a D1 database with `npx wrangler d1 create trustchain-ai` and put its returned ID in `wrangler.jsonc`.
2. Apply the schema with `npx wrangler d1 migrations apply DB --remote`.
3. Configure `APP_PASSWORD` and a long random `SESSION_SECRET` using `npx wrangler secret put APP_PASSWORD` and `npx wrangler secret put SESSION_SECRET`.
4. Optionally add `OPENAI_API_KEY` with `npx wrangler secret put OPENAI_API_KEY`.
5. Build with `npm run build` and deploy with `npx wrangler deploy`.

The production workspace uses a shared password and signed, HTTP-only session cookie. Do not deploy with a placeholder database ID or weak secrets.

## Main capabilities

- Document intake, provenance tracking, duplicate detection, and evidence extraction.
- Deterministic normalization, conflict detection, missing-information analysis, and confidence scoring.
- Versioned policy rules and explainable decisions.
- Hash-chained audit trails with verification.
- Counterfactual simulations, human review, outcomes, calibration, and drift monitoring.

## Repository map

```text
src/lib/engine/             deterministic decision and learning modules
src/lib/server/             optional AI extraction and deterministic fallback
src/lib/database.server.js  D1-backed record storage
src/lib/server-fns.js       case intake, extraction, and evaluation
src/lib/server-fns-learning.js outcomes, calibration, drift, simulation, and review
src/routes/_authed/         workspace pages
migrations/                 D1 schema migrations
scripts/engine-check.mjs    deterministic engine self-check
```

## Engine self-check

```bash
npx esbuild scripts/engine-check.mjs --bundle --format=esm --platform=node --outfile=check.mjs
node check.mjs
```

The self-check covers approvals, conflicts, missing evidence, policy violations, duplicate sources, reproducibility, audit-chain tampering, calibration, and drift.

## Limitations

- Confidence is an explainable composite score, not a probability until calibrated on held-out outcomes.
- Counterfactuals are simulations, not causal evidence.
- Hash integrity proves consistency with a recorded hash, not that a document was genuine when issued.
- OCR for scanned documents is not included.
- Calibration and drift need sufficient real outcome history.
