# Food Processing OS

India-first platform for food sourcing, procurement, manufacturing, quality, traceability and trade.

## Local development

Use Node.js 24 and npm 11. The tested Node version is recorded in `.nvmrc`. Install from the root so every workspace uses the same lockfile.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The public foundation includes English and Hindi routes. `/api/health` checks application liveness. For Supabase-backed accounts and organisation setup, see the [identity runbook](docs/operations/identity.md).

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

The browser suite starts the production build. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if you are using a locally managed Chromium binary.

## Repository layout

| Directory | Purpose |
| --- | --- |
| [apps/web](apps/web/README.md) | Next.js App Router application, UI, localisation and server-side domain modules. |
| [supabase](supabase/README.md) | Versioned PostgreSQL migrations and database tests. |
| [tests](tests/README.md) | Cross-module integration and browser tests. |
| [docs](docs/architecture/README.md) | Module ownership, operational runbooks and [delivery status](docs/delivery-status.md). |

The foundation pins Next.js, React, TypeScript, Tailwind, the Supabase clients, ESLint and Playwright. Domain features add dependencies when they have a working integration and tests. Supabase configuration names are documented in `apps/web/.env.example`. Store actual environment values outside source control.
