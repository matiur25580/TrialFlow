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

## Safety and scope
Participant references are pseudonyms only. Do not enter names, contact details, dates of birth, medical history, clinical outcomes, source documents or other direct/indirect identifiers. This is not an EDC/CTMS integration, clinical decision-support system, ethics approval workflow, validated software, or regulatory certification. Audit events are application-level records and are not tamper-proof. Access tokens are stateless and short-lived; production deployments should add revocation/refresh-session controls, secure cookie strategy, stronger key management, rate limiting and operational monitoring before handling sensitive data.

- **M3 — Study milestone & oversight management:** site-linked operational milestones, guarded status transitions, overdue tracking and organization-scoped study oversight analytics.

- **M4 — Quality deviation & CAPA:** operational quality event reporting, severity triage, corrective/preventive actions and role-verified closure.
