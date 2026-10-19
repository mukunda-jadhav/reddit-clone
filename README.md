# Freespace

Render Node web service + Neon PostgreSQL + Firebase Google authentication + Cloudinary uploads.

## Deploy

Connect this repository in Render using **New > Blueprint** (`render.yaml`). Fill in the eight provider variables from `.env.example`.

For a manual Node Web Service:
- Build: `npm ci && npm run build`
- Start: `npm run db:migrate && npm start`
- Health check: `/api/health`

See [FREESPACE-SETUP.md](FREESPACE-SETUP.md) for provider setup. No Cloudflare or R2 subscription is required. Never commit `.env` or secrets.

## Local development

Use Node 22.16+. Copy `.env.example` to `.env`, fill provider values, then run `npm ci`, `npm run db:migrate`, and `npm run dev`. Preview: http://127.0.0.1:5173. Use a separate Neon development database/branch.

## Tests

`npm test` runs PostgreSQL/PGlite permission regressions and Cloudinary adapter checks. `npm run build` checks TypeScript and builds production Next.js. Live provider integration still needs your credentials.

Earlier Sites/Cloudflare tooling and `drizzle/` are legacy references. Render uses `migrations/0001_postgres.sql` and the commands above. Existing D1/R2 data is not transferred automatically. See [FEATURE-AUDIT.md](FEATURE-AUDIT.md) for feature limitations.
