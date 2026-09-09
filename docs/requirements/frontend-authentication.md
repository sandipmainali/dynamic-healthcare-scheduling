# Frontend Authentication Requirements

Status: Approved implementation contract  
Owner: Web Platform + Security  
Applies to: Next.js App Router, React, TypeScript, Tailwind, Supabase Auth

## Product rule

There are two different onboarding models:

| Account | Public signup | Login | Activation authority |
| --- | ---: | ---: | --- |
| Patient | Yes | Yes | Verified email plus active application account |
| Doctor | No | Yes, after invitation | Compliance/admin verification and MFA |
| Receptionist | No | Yes, after invitation | Admin verification and MFA |
| Admin | No | Yes, after invitation | Super-admin and MFA |
| Super-admin | No | Yes, after one-time bootstrap | Security/operations and MFA |

The browser never selects a role, submits an `authSubject`, or decides whether an
account is active. Supabase proves identity; the server and Prisma determine
application authorization.

## Route contract

### Public routes

- `/login`: email/password login for every account type.
- `/signup`: patient-only signup; explicitly states that staff use invitations.
- `/verify-email`: explains pending verification and supports resend.
- `/forgot-password`: starts Supabase recovery without account enumeration.
- `/reset-password`: sets a new password from a valid recovery session.
- `/auth/callback`: exchanges an allow-listed Supabase code for a session.
- `/invite/accept`: accepts a staff invitation, sets password, and begins MFA setup.

### Authenticated routes

- `/account`: shared profile, email, security, MFA, and logout controls.
- `/patient`: patient dashboard and appointment workflows.
- `/doctor`: doctor schedule, availability, queue, and consultation workflows.
- `/reception`: queue and walk-in workflows.
- `/admin`: operational management, doctor invitations, and scoped administration.
- `/admin/users`: admin-only lifecycle actions.
- `/super-admin`: governance, role assignment, audit, and break-glass controls.

The server layout must redirect by server-derived role after calling the existing
user-context guard. Client-side route guards are only for UX and must not be relied
on for authorization.

## Required UX behavior

1. Login uses generic errors such as "Email or password is incorrect"; it must not
   reveal whether an email exists.
2. Signup collects only patient profile fields, validates password policy locally,
   calls Supabase `signUp`, and shows a verification-pending state.
3. A verified patient with an inactive or incomplete application profile is sent to
   profile completion, not directly to booking.
4. Unverified patients may access only verification and account-help screens.
5. Staff invitation pages show inviter/organization context, expiry, and a clear
   expired/revoked state. They never allow role editing.
6. Staff must complete MFA enrollment before the server can treat the account as
   `ACTIVE`.
7. Logout calls Supabase sign-out, clears the session through the SSR cookie path,
   and returns to `/login`.
8. Password recovery and invite acceptance never put tokens in application logs or
   persist them in browser storage.
9. Forms are keyboard accessible, announce errors, disable duplicate submissions,
   preserve safe return paths, and work at mobile widths.
10. PHI is not rendered in auth telemetry, analytics events, or error messages.

## Acceptance criteria

- Patient can sign up, receive a verification email, return through the callback,
  log in, recover a password, and log out.
- An unverified patient cannot create an appointment hold.
- A doctor cannot reach the doctor application from a public signup path.
- An invited doctor can accept the invite, set a password, enroll MFA, complete
  profile requirements, and remains blocked until server activation.
- An admin cannot create or promote a super-admin.
- A suspended user is redirected to an account-disabled screen and receives 403
  from protected APIs even with an otherwise valid Supabase session.
- Refreshing any protected route preserves the session without flashing protected
  content to an unauthenticated user.
- Browser tests cover success, validation, expired links, duplicate submits,
  network failure, recovery, and role-based redirects.

## Definition of done

Frontend auth is complete only when the route, loading/error/empty states,
server authorization, Supabase configuration, audit event, accessibility check,
unit/component test, end-to-end happy path, and rollback/runbook entry are present.
