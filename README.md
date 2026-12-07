# TrialFlow

Clinical research operations workspace for study administration, site coordination, protocol version tracking and pseudonymous visit planning.

## Milestone 2 — study and site operations
- Organization registration/login with scrypt password hashing and short-lived HMAC-signed access tokens.
- Organization-scoped study and site registry, protocol version records, pseudonymous visit scheduling and audit events.
- Role gates: owner, study manager, site coordinator and read-only.
- Every domain query is scoped by the authenticated organization claim; clients cannot select a tenant by submitting an organization ID.
- List endpoints provide bounded result sizes and study pagination.

## Local development
1. Copy `.env.example` to `.env` and set `AUTH_TOKEN_SECRET` to a random value of at least 32 characters.
2. Start MongoDB (for example with `docker compose up -d mongodb` if a database service is configured locally).
3. Run `npm install`, then `npm run dev -w @trialflow/api` and `npm run dev -w @trialflow/web`.

## API
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `/api/v1/studies`, `/api/v1/sites`, `/api/v1/protocols`, `/api/v1/visits`, `GET /api/v1/audit`
- Protected endpoints require `Authorization: Bearer <access-token>`.

## API and security documentation

- [Implemented API reference](docs/API.md)
- [Security test matrix and prioritized assurance gaps](docs/security-test-matrix.md)

## Safety and scope
Participant references are pseudonyms only. Do not enter names, contact details, dates of birth, medical history, clinical outcomes, source documents or other direct/indirect identifiers. This is not an EDC/CTMS integration, clinical decision-support system, ethics approval workflow, validated software, or regulatory certification. Audit events are application-level records and are not tamper-proof. Access tokens are stateless and short-lived; production deployments should add revocation/refresh-session controls, secure cookie strategy, stronger key management, rate limiting and operational monitoring before handling sensitive data.

- **M3 — Study milestone & oversight management:** site-linked operational milestones, guarded status transitions, overdue tracking and organization-scoped study oversight analytics.

- **M4 — Quality deviation & CAPA:** operational quality event reporting, severity triage, corrective/preventive actions and role-verified closure.


---

## Enterprise project guide

### Product positioning
Clinical operations teams coordinate study portfolios, sites, participant workflow references, protocol deviations, safety-event records and monitoring activities.

### Capability map
- Clinical trial operations overview
- Study portfolio registry
- Site activation readiness
- Investigator and site directory
- Participant screening tracker
- Visit and milestone schedule
- Protocol deviation register
- Safety event workflow
- Data query resolution
- Monitoring visit workspace
- Study document index
- Trial oversight and audit reporting

### Architecture and engineering approach
Build on the repository's existing React, TypeScript, Express and MongoDB/Mongoose foundation. Keep domain rules and authorization in the API, validate untrusted input at boundaries, and preserve tenant scope and auditable workflow decisions where implemented.

### Security and operational guidance
- Keep production secrets outside source control; use managed secret injection and HTTPS.
- Apply least privilege, bounded pagination, validated lifecycle transitions and server-side authorization.
- Treat the frontend as a user-experience layer, not a security boundary.
- The feature and integration boundaries documented in the milestone notes remain authoritative.

### Quality gates
Run the repository's documented typecheck, test, lint/format and build commands before release. Verify CI against the exact commit being reviewed.

### Industry-aligned roadmap candidates
Potential future investments include SSO/MFA, lifecycle-based provisioning, event-driven integrations with retry/idempotency contracts, richer observability and service objectives, accessibility verification, retention controls, recovery exercises and threat-model review. These are candidates, not claims of delivered functionality.

## Illustrative dashboard gallery
The 12 dashboard concepts below are arranged in a **single vertical column**. All records, counts and chart values are fictional sample data. These are illustrative mockups, not captured product screenshots, live metrics or proof that every pictured workflow is implemented.

![TrialFlow — 12 illustrative dashboard concepts](docs/assets/dashboard-gallery.svg)

1. **Clinical trial operations overview** — A concept view showing the workflow context, operational signals and review priorities for clinical trial operations overview.
2. **Study portfolio registry** — A concept view showing the workflow context, operational signals and review priorities for study portfolio registry.
3. **Site activation readiness** — A concept view showing the workflow context, operational signals and review priorities for site activation readiness.
4. **Investigator and site directory** — A concept view showing the workflow context, operational signals and review priorities for investigator and site directory.
5. **Participant screening tracker** — A concept view showing the workflow context, operational signals and review priorities for participant screening tracker.
6. **Visit and milestone schedule** — A concept view showing the workflow context, operational signals and review priorities for visit and milestone schedule.
7. **Protocol deviation register** — A concept view showing the workflow context, operational signals and review priorities for protocol deviation register.
8. **Safety event workflow** — A concept view showing the workflow context, operational signals and review priorities for safety event workflow.
9. **Data query resolution** — A concept view showing the workflow context, operational signals and review priorities for data query resolution.
10. **Monitoring visit workspace** — A concept view showing the workflow context, operational signals and review priorities for monitoring visit workspace.
11. **Study document index** — A concept view showing the workflow context, operational signals and review priorities for study document index.
12. **Trial oversight and audit reporting** — A concept view showing the workflow context, operational signals and review priorities for trial oversight and audit reporting.
