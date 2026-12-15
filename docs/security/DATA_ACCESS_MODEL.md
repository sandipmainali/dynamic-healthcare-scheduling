# Clinical data access model

The application keeps clinical table access behind authenticated Next.js server routes and services. Browser clients use Supabase Auth and private Storage; they do not query clinical tables through the Supabase Data API. Production inspection confirmed Prisma's `DATABASE_URL` connects as `postgres` with `BYPASSRLS`; PostgreSQL RLS therefore does not scope Prisma requests. API authorization is the control for application requests, and the database-owner connection is a separate least-privilege hardening gap.

## Database boundary

`supabase/migrations/20261214000000_server_only_public_data_access.sql` enables RLS on every table in `public` (including `consultation_notes`, `medical_documents`, `waitlist_entries`, `audit_logs`, and `invitations`), installs a restrictive deny policy for browser roles, revokes table, sequence, and function privileges from `PUBLIC`, `anon`, and `authenticated` (with only the internal policy helper callable by `authenticated`), and removes `CREATE` on the schema from browser roles. It asserts the presence and deny-policy coverage of all 27 Prisma tables. Default privileges deny grants on future objects but do not enable RLS automatically; every future public table must be RLS-enabled and covered by the deny policy in its migration. The database owner and `service_role` remain server-side only.

Legacy permissive row policies are retained only as defense in depth for the existing patient, appointment, queue, and directory access paths. Patient rows and appointments remain scoped to the signed-in patient; doctor appointment/queue and staff policy branches require AAL2. The restrictive deny policy and grants deny direct Data API table access even if a permissive policy is added later. Do not grant browser roles access to clinical tables without replacing this API-only design with per-request user-context database sessions and a reviewed role/table policy matrix.

The API must continue to authorize each resource: patients may access their own records; a doctor may access records tied to their appointments; active doctor, reception, and administrator accounts require fresh AAL2 or an approved trusted-device proof within the 24-hour policy window; finalized patient-visible consultation notes exclude private notes; documents are signed only for the owner or treating doctor; audit and outbox data remain server-only. A future database-enforced per-user RLS design requires a non-owner `NOBYPASSRLS` runtime role and trusted per-request identity context inside every Prisma transaction; enabling `FORCE ROW LEVEL SECURITY` alone would not work with the current `postgres` role or context-free Prisma access.

| Principal | Default application scope |
| --- | --- |
| Patient | Own profile, appointments, documents, notifications, and finalized patient-visible notes |
| Treating doctor | Assigned appointment, patient clinical profile, consultation notes, and attached documents |
| Receptionist | Scheduling, queue, check-in, and payment operations; no clinical-profile card or consultation-note access |
| Administrator | Administrative configuration and operational access; no default clinical-note or document access |

Any wider access requires a separately approved, audited workflow; do not broaden a generic staff role to bypass treating-doctor scoping.

## Patient booking eligibility

A patient must have a nonblank first and last name, a valid date of birth that is not in the future, and a valid Nepal `+977` phone number before booking. Verified email remains required by patient authentication. Address, emergency contact, insurance, and medical-history details are optional for booking. The UI redirects incomplete patients to their profile, and the booking endpoint repeats the check. `profileCompletedAt` is set only when those required fields are actually present.

## Deployment verification

The server-only RLS migration was applied to fresh staging after all 16 Prisma migrations and separately applied to production on 2026-12-14. Post-commit checks confirmed RLS and restrictive deny policies on 28/28 public tables and zero table/sequence grants to `anon` or `authenticated` in both environments. An anonymous production request for patient rows returned HTTP 401. Supabase Advisor and authenticated-role direct-data tests remain outstanding. Do not assume the repo's `npm run db:supabase` helper is a one-file migrator—it replays every SQL file without a migration ledger.

```sql
SELECT c.relname
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND NOT c.relrowsecurity;

SELECT n.nspname AS schema_name, c.relname AS table_name, browser_role.role_name, privilege.privilege_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN (VALUES ('anon'), ('authenticated')) AS browser_role(role_name)
CROSS JOIN (
  VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
         ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')
) AS privilege(privilege_name)
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND has_table_privilege(
    browser_role.role_name,
    format('%I.%I', n.nspname, c.relname),
    privilege.privilege_name
  );
```

Also verify that `has_table_privilege('anon', 'public.patients', 'SELECT')` and the equivalent `authenticated` check both return false. Verify browser login, profile editing, private document storage, patient booking, assigned-doctor access, and staff MFA through the application API. Prisma-owner bypass means direct SQL checks as the application role do not prove row-level API scoping.
