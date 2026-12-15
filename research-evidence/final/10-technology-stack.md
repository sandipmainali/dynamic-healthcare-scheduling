# Technology stack

Versions below describe the repository manifest/lockfile and the local installed Next.js package observed on 14 December 2026. They do not establish the versions used by any deployed environment.

| Area | Package/version | Purpose in this project |
| --- | --- | --- |
| Web framework | Next.js 16.5.0 | App Router pages, layouts, and server route handlers |
| UI | React 19.2.8 | Server and interactive client components |
| Language | TypeScript 5.9.3 | Application and generated-client types |
| Styling | Tailwind CSS 4.3.3 | Utility styles and design tokens |
| Database access | Prisma 7.10.0, `@prisma/adapter-pg` 7.10.0, `pg` 8.23.0 | PostgreSQL schema, queries, transactions, and migrations |
| Identity and storage | Supabase JS 2.112.4, Supabase SSR 0.12.5 | Authentication and private object storage clients |
| Payments | Stripe 22.6.2, Stripe.js 9.17.0, React Stripe 6.12.0 | Checkout and webhook code paths |
| Validation | Zod 4.4.3 | Request and environment schemas |
| Tests | Vitest 4.1.11 | Unit and database-backed test definitions |
| Static checks | ESLint 9, TypeScript compiler | Linting and type checking |
| Runtime baseline | Node.js 22 | Docker and CI configuration baseline |

The application uses PostgreSQL 16 in the local Compose configuration. Supabase provides the identity/storage integration; a local PostgreSQL container alone does not provide Supabase Auth. Stripe, eSewa, cash, and reminder code paths require their own provider and operational configuration.

## Design rationale and limits

The code keeps application routes, domain services, and persistence in a layered monolith. This gives booking and payment operations direct access to database transactions and constraints without introducing distributed service boundaries. The repository does not establish that this architecture has been evaluated under production load.

There is no authored machine-learning inference service, external messaging provider, video-conferencing integration, or enterprise SSO adapter. The duration estimator is rules-based. Package availability or enum values do not count as an implemented capability.

See the package manifest and lockfile for exact dependency resolution. Recheck them after dependency updates; do not copy these versions into a deployment claim without verifying that environment's build artifact.

