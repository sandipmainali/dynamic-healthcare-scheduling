# Dynamic Healthcare Appointment Scheduling System

## Project summary

This project is a web app for managing outpatient appointments. Patients can find doctors, book or cancel appointments, and join a waitlist. Doctors and clinic staff can manage schedules, queues, and visit records. The app also includes payment options, notifications, and medical document access.

Appointment times are calculated from clinic and doctor settings using fixed rules. The app does not use machine learning to predict appointment length or demand.

This is an academic and development project. Some features still need more testing and operational checks before they are ready for real patient use. 

## What the application supports

- Patients can create an account, find doctors, book or cancel appointments, and request an earlier appointment through the waitlist.
- Doctors can set availability and schedule blocks, manage their queues, and write consultation notes.
- Reception staff can manage appointments, check patients in, and record attendance outcomes.
- The app can place temporary booking holds and record Stripe, eSewa, and cash payment activity.
- Users can receive in-app notifications. The server can send transactional email when Brevo is configured.
- Medical documents are stored privately and access is checked by user role and appointment relationship.
- Administrators can invite and manage clinic staff.

These are features in the project code. Their testing and deployment status varies; see the [project review](docs/PROJECT_STATUS_REPORT.md) for details.

The following are features in the project code. Testing and deployment status differ between them; see the [project review](docs/PROJECT_STATUS_REPORT.md) for the details.

## Technology

| Area What we use now |

| --- | --- |

| Web application | Next.js 16.5.0 App Router, React 19, TypeScript |

| Styling | Tailwind CSS 4 and project components |

| Database | PostgreSQL with Prisma 7.10.0 |

Identity and storage | Supabase Auth and private Supabase Storage |

| Payments | Stripe, eSewa callback integration and reception cash records |

| Validation and tests | Zod 4 and Vitest 4 |

| Deployment support | Node 22 Docker image, GitHub Actions and Vercel metadata |