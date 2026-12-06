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
