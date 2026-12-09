# TrialFlow security test matrix

This document separates existing automated evidence from outstanding assurance work. A listed gap is not proof of a vulnerability.

## Existing automated evidence

| Area | Automated evidence in current suite | Limitation |
|---|---|---|
| HTTP foundation | Liveness, platform capability metadata and stable 404 response | Readiness state is not currently asserted |
| Milestone workflow | Unit tests for allowed and rejected milestone transitions; unauthenticated milestone and analytics checks | No persisted tenant/role/concurrency matrix |
| Quality workflow | Unit tests for allowed and rejected quality-event transitions; unauthenticated list/create checks | No end-to-end triage/closure/verification coverage |

## Prioritized assurance gaps

### P0 — before production use with sensitive trial data
- Cross-organization isolation tests for studies, sites, protocol versions, visits, milestones, quality events, analytics and audit.
- Full role matrix for owner, study_manager, site_coordinator and read_only on every read/write operation.
- Token tests for expiry, signature tampering, malformed claims, secret misconfiguration and account removal.
- Review account-enumeration behavior and add credential-stuffing controls. A process-local registration/login throttle now allows five attempts per source IP per 15-minute window; use a shared store and distributed abuse controls before multi-instance production deployment.
- Tests proving strict quality-event schemas reject participant identifiers and other unapproved fields.
- Concurrency tests for milestone transitions and quality-event triage/closure; verify audit attribution and atomicity.
- Threat model and privacy review before storing any personal or clinical information; current product boundary explicitly prohibits it.

### P1 — high-value workflow assurance
- Tenant-scoped study/site reference rejection on protocol, visit, milestone and quality-event creation.
- Validation boundaries for malformed IDs, pagination, filters, date coercion and duplicate organization-scoped identifiers.
- Quality-event triage required fields, owner-role constraints, due dates and corrective/preventive action validation.
- Verify only owner/study_manager can close; resolution notes and void reasons must be enforced.
- Audit organization/actor attribution and exclusion of credentials, tokens and sensitive payloads.
- Readiness endpoint behavior for disconnected, connecting and connected MongoDB states.

### P2 — operational hardening
- Refresh-token rotation/revocation and secure browser session storage with CSRF protections where cookie sessions are adopted.
- Managed secret rotation, key lifecycle, structured log redaction and request correlation.
- Database transaction strategy for account creation and paired domain/audit writes.
- Retention/deletion controls, backup/restore exercises and monitoring/alerting.
- Independent security assessment and validation appropriate to the intended regulated environment.

## Validation commands

Run `npm run typecheck`, `npm test`, `npm run audit` and `npm run build` at repository root. CI results apply only to the exact reviewed commit. No deployment, clinical validation, GCP certification or regulatory approval is implied.

## Newly added current-account authorization evidence

- MongoDB-backed two-organization study isolation.
- Existing access tokens are checked against the current account record on every protected request; role downgrades immediately remove write access.
- Deleting an account invalidates its previously issued access tokens.
- The CI workflow provisions MongoDB 8 and supplies a test-only token secret for these integration tests.
