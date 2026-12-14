# Project overview

## Purpose

I developed Dynamic Healthcare Appointment Scheduling System to explore how a clinic can coordinate outpatient appointments across patients, doctors, reception staff, and administrators. The application combines doctor discovery, availability calculation, appointment holds, payment records, queue management, and waitlist offers in one web system.

The engineering problem is a coordination problem: a slot must reflect a doctor's schedule, visit length, blocked time, current appointments, and temporary reservations. The system also needs to preserve ownership and lifecycle rules when a patient books, pays, cancels, or accepts an earlier offer.

## Contribution and scope

My contribution is the design and implementation of the full-stack application, including its role-aware pages and API routes, server-side scheduling services, PostgreSQL/Prisma data model, and supporting security and deployment documentation. The repository is the primary evidence of implementation. The status report records which behavior has additional test or deployment evidence.

The project demonstrates a deterministic duration heuristic and rules-based availability. It does not demonstrate a trained model, prediction accuracy, clinical prioritization efficacy, reduced waiting times, or improved capacity. “Dynamic” describes the changing schedule and reservation workflows; it does not imply machine learning.

## Intended users

- Patients use the public discovery and patient booking workflows.
- Doctors manage availability and work with assigned appointments and consultation records.
- Reception staff manage check-in, queue, and cash-payment operations.
- Administrators manage departments, staff invitations, fees, and selected clinic settings.

The application has role-specific code paths. Their presence is not a claim that every permission has been verified in a live deployment. Current access boundaries and outstanding checks are in [the data access model](../../docs/security/DATA_ACCESS_MODEL.md) and [security findings](../../docs/security/SECURITY_AUDIT.md).

## Boundaries

This is an academic engineering project, not a validated clinical system. I have not established patient outcomes, clinical suitability, legal compliance, service availability, disaster recovery, or safe performance under a defined production workload. Payment-provider integrations are code paths; source code does not prove live credentials, provider acceptance, settlement, or refund completion.

The current test history is summarized in [testing and quality](08-testing-and-quality.md). It records the last preserved run separately from test files added later. The evidence package avoids presenting unexecuted procedures as results.

