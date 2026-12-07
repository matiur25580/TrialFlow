# TrialFlow API reference

Base path: `/api/v1`. Routes and behavior below reflect the current Express router. This is an implementation reference, not a statement of clinical validation, regulatory compliance or deployed availability.

## Health and platform metadata

| Method | Path | Auth | Contract |
|---|---|---|---|
| GET | `/health/live` | Public | Process liveness |
| GET | `/health/ready` | Public | Returns HTTP 200 only when MongoDB is connected; returns HTTP 503 with `not-ready` and `disconnected`, `connecting` or `disconnecting` otherwise |
| GET | `/api/v1/platform` | Public | Product version, implemented capability identifiers and currently empty integrations list |

## Authentication and identity

| Method | Path | Auth | Contract |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | Creates an owner account and organization; password 12–128 characters |
| POST | `/api/v1/auth/login` | Public | Verifies email/password and issues an access token |
| GET | `/api/v1/auth/me` | Bearer | Returns current account identity and organization |

Passwords use scrypt with a per-account random salt. Access tokens are HMAC-SHA256 signed and expire after 30 minutes. Configure `AUTH_TOKEN_SECRET` to a random value of at least 32 characters in production. There is no refresh-token rotation or token revocation mechanism currently implemented. Registration and login are each limited to five attempts per source IP in a 15-minute fixed window; excess requests receive HTTP 429 with `Retry-After`. The current limiter is bounded and process-local, so multi-instance deployments must replace/share the limiter store (for example, Redis) before relying on a cluster-wide limit.

## Study and site operations

| Method | Path | Role | Contract |
|---|---|---|---|
| GET | `/api/v1/studies?status=&page=&limit=` | Any authenticated role | Lists tenant studies; bounded pagination (limit up to 100) |
| POST | `/api/v1/studies` | owner, study_manager | Creates study with code, title, phase and optional description |
| GET | `/api/v1/sites?studyId=` | Any authenticated role | Lists tenant sites, optionally filtered by study |
| POST | `/api/v1/sites` | owner, study_manager, site_coordinator | Creates a site after tenant-scoped study validation |
| GET | `/api/v1/protocols?studyId=` | Any authenticated role | Lists tenant protocol-version records |
| POST | `/api/v1/protocols` | owner, study_manager | Adds a protocol version after tenant-scoped study validation |
| GET | `/api/v1/visits?studyId=&status=` | Any authenticated role | Lists pseudonymous visit schedule records |
| POST | `/api/v1/visits` | owner, study_manager, site_coordinator | Schedules a pseudonymous visit after tenant-scoped study/site validation |

Study phases: early, I, II, III, IV and observational. Site statuses: setup, ready, active, suspended and closed. Protocol records are separate version entries; an existing version is not overwritten. Visit records contain a pseudonym, visit label, schedule and status; they are not participant identity or clinical records.

## Study milestones and oversight

| Method | Path | Role | Contract |
|---|---|---|---|
| GET | `/api/v1/milestones?studyId=&siteId=&status=&page=&limit=` | Any authenticated role | Lists tenant milestones; bounded pagination (limit up to 100) |
| POST | `/api/v1/milestones` | owner, study_manager, site_coordinator | Creates study-linked, optionally site-linked milestone |
| PATCH | `/api/v1/milestones/:id/status` | owner, study_manager, site_coordinator | Applies guarded transition; notes required for blocked/completed/cancelled |

Milestone categories include startup, ethics, site activation, recruitment, monitoring, data review and closeout. Allowed transitions are planned → in_progress/blocked/cancelled; in_progress → blocked/completed/cancelled; blocked → in_progress/cancelled. Completion records an actual date. Conditional updates reject concurrent stale transitions.

| Method | Path | Role | Contract |
|---|---|---|---|
| GET | `/api/v1/analytics/overview?studyId=` | Any authenticated role | Returns tenant-scoped study/site/protocol counts, pseudonymous visit counts by status, milestone counts by status and overdue milestone count |

Analytics describe operational records only. Visit counts do not represent participant enrollment, attendance, clinical outcomes or regulatory readiness.

## Quality deviation and CAPA operations

| Method | Path | Role | Contract |
|---|---|---|---|
| GET | `/api/v1/quality-events?studyId=&siteId=&status=&severity=` | Any authenticated role | Lists tenant quality events, maximum 200 |
| POST | `/api/v1/quality-events` | owner, study_manager, site_coordinator | Reports a study-linked event; request schema rejects additional fields |
| PATCH | `/api/v1/quality-events/:id/triage` | owner, study_manager, site_coordinator | Triage open event with severity, owner role, due date, corrective and preventive actions |
| PATCH | `/api/v1/quality-events/:id/status` | owner, study_manager, site_coordinator | Starts action, verifies closure, or voids with required reason |

Quality event categories include protocol/process deviation, documentation issue, data quality, site readiness and safety escalation. Lifecycle: open → triaged → action_in_progress → verified_closed; void is allowed from open or triaged. Only owner or study_manager may verify closure, and resolution notes are required. These are operational quality records, not a clinical safety reporting system or validated QMS.

## Audit

| Method | Path | Role | Contract |
|---|---|---|---|
| GET | `/api/v1/audit` | Any authenticated role | Returns up to 100 most recent audit records for the authenticated organization |

Audit events are application-level records, not cryptographically immutable or tamper-proof evidence.

## Security, privacy and errors

- Protected routes require `Authorization: Bearer <access-token>`. Organization scope comes from signed token claims; client-supplied organization identifiers are not trusted for tenant selection.
- Role checks are performed server-side. Cross-tenant study/site reference checks include the authenticated organization.
- Common errors include `UNAUTHORIZED` (401), `FORBIDDEN` (403), `VALIDATION_ERROR` (400), `INVALID_TRANSITION`/state conflicts (409), `NOT_FOUND` (404) and generic `INTERNAL_ERROR` (500).
- Helmet, configured-origin CORS and a 256 KB JSON body limit are enabled.
- Do not enter participant names, contact details, dates of birth, medical history, clinical outcomes, source documents or other direct/indirect identifiers. Use pseudonyms only.
- No EDC/CTMS, ethics committee, regulator, clinical safety or external study-system integration is currently declared. This software is not clinically validated, regulatory certified or a substitute for validated trial systems.
