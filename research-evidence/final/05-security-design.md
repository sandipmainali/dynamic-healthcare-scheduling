# Security design and evidence limits

## Design

The application authenticates browser users through Supabase Auth and loads application roles and status from PostgreSQL through Prisma. Authorization is enforced in server-side guards and resource-specific queries. Active staff access is subject to the staff MFA policy. Medical files are stored in a private bucket and issued through authorized server paths.

The browser is not intended to query clinical tables through the Supabase Data API. The server-only access migration enables RLS and a restrictive deny policy across public tables, revokes browser-role table/sequence grants, and checks table coverage. The current deployment record says the boundary was applied and catalog-checked in staging and production on 14 December 2026. Prisma uses a server-side database-owner connection that bypasses RLS, so application authorization remains a critical control. Details and verification queries are in the [data access model](../../docs/security/DATA_ACCESS_MODEL.md).

## Current controls and open checks

- Role, active-status, and staff MFA checks are implemented in server-side guards.
- Patient booking input excludes patient-supplied duration and clinical priority; the service derives duration and checks the doctor's availability.
- Doctor check-in is scoped to appointments assigned to that doctor; reception and administrators have broader operational access.
- Medical-document downloads use private storage and an authorization path. Malware scanning is disabled, so uploads are explicitly unscanned.
- The server-only public-table boundary has deployment-reported catalog checks; authenticated-role direct-data tests remain outstanding.
- Security findings SEC-F01 to F06 have current dispositions in the [security audit](../../docs/security/SECURITY_AUDIT.md). SEC-F05 remains open because same-patient idempotency-key reuse is not yet bound to a canonical payload.
- Payment settlement, provider-backed refunds, request throttling, seed safety, clinical note revision history, and recovery evidence remain incomplete or unverified.

## Threat boundaries

Application checks protect requests that pass through the server. A database-owner credential, service-role key, or other server secret must remain outside browser code and logs. A successful anonymous denial does not prove that authenticated users cannot query data directly. Conversely, the presence of RLS SQL does not prove that it is installed or correctly configured; the deployment-specific catalog record is the evidence for that claim.

Source inspection and unit tests do not establish protection against all attacks. This document does not claim a penetration test, dependency audit, clinical risk assessment, or HIPAA, GDPR, or Nepal-specific compliance determination.

