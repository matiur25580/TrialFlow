# TrialFlow architecture

## Milestone 1
React 19 + TypeScript + Vite frontend and Express 5 + TypeScript + Mongoose API in npm workspaces. Environment validation, Helmet, explicit CORS, bounded JSON parsing, Pino redaction, stable errors, health endpoints, Docker and CI.

## Milestone 2 — study/site operations
- Mongoose collections: Account, Study, StudySite, ProtocolVersion, StudyVisit and AuditEvent.
- Authentication uses scrypt password hashes with per-account random salts and 30-minute HMAC-SHA256 bearer tokens. The token secret must be at least 32 characters in production.
- Organization ID is derived only from the signed token. Study/site/protocol/visit queries and reference checks include that organization ID.
- Role permissions are enforced server-side. Unique compound indexes scope study codes, site codes and pseudonymous visit labels to the organization/study.
- Protocol versions are stored as separate records; existing versions are not overwritten.
- Visit scheduling stores pseudonymous participant codes only, never participant identity or clinical information.
- Audit records are append-oriented application records, not cryptographically immutable evidence.

## Production hardening still required
Refresh-token rotation/revocation, rate limiting, stronger key management, secure browser session storage, audit tamper-evidence, DB transaction strategy, concurrency tests, retention controls, independent security review and operational observability. No EDC/CTMS, ethics, regulatory or clinical validation claims are made.


## Milestone 3 — study milestone tracking & oversight analytics
- Organization-scoped study milestones, optionally linked to a site, with unique study/site codes, category, planned date, accountable role and notes.
- Milestone lifecycle: planned → in progress → completed; blocked and cancelled states are supported with guarded transitions and required notes.
- Study oversight endpoint summarizes study/site/protocol counts, pseudonymous visit schedule counts, milestone statuses and overdue milestones.
- The React workspace includes a milestone register with status updates and an oversight dashboard.

### API
- `GET /api/v1/milestones?studyId=&siteId=&status=&page=&limit=`
- `POST /api/v1/milestones`
- `PATCH /api/v1/milestones/:id/status`
- `GET /api/v1/analytics/overview?studyId=`

### Interpretation boundary
Overdue status is based on planned dates for non-terminal milestones. Visit counts describe pseudonymous visit schedule records only, not enrollment, attendance, clinical outcomes, ethics approval or regulatory readiness. No EDC/CTMS or clinical-data integrations are connected.


## Milestone 4 — quality deviation & corrective/preventive action workflow
- Tenant-scoped operational quality events linked to a study and optionally a site. Event categories cover protocol/process deviations, documentation/data-quality issues, site readiness and operational safety escalations.
- Event lifecycle: open → triaged → action in progress → verified closed. Void is permitted only while open or triaged.
- Triage requires severity, accountable organization role, due date, corrective action and preventive action.
- Verified closure requires resolution notes and an owner or study-manager role. Status updates use conditional writes and append audit events.
- React quality event register supports event reporting, triage, action progression and verified closure.

### API
- `GET /api/v1/quality-events?studyId=&siteId=&status=&severity=`
- `POST /api/v1/quality-events`
- `PATCH /api/v1/quality-events/:id/triage`
- `PATCH /api/v1/quality-events/:id/status`

### Data boundary
Quality events are operational process records. Request schemas are strict and do not accept additional participant/subject data fields. Users must not include participant identifiers, medical details or clinical outcomes in free-text descriptions. This workflow is not a clinical safety reporting system, validated QMS, regulator submission service or certification of GCP compliance. Audit records remain application-level records, not tamper-proof evidence.
