# Web application

| Path | Responsibility |
| --- | --- |
| `src/app/` | Next.js pages, layouts, route handlers, and route-level loading and errors. |
| `src/components/` | Accessible components reused across workflows. |
| `src/locales/` | Hindi and English message catalogs. |
| [`src/server/`](src/server/README.md) | Server-only integrations and domain modules. |
| `public/` | Public static assets such as icons and installation artwork. |

Run development, lint, type checking and builds from the repository root. Public route segments `/en` and `/hi` select the document language. The app loads without external services. Set Supabase values in `.env.local` when implementing the authenticated workflows.
