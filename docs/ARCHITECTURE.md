# TrialFlow architecture

## Milestone 1 — enterprise foundation
TrialFlow is an npm-workspaces monorepo with a React 19 + TypeScript + Vite web shell and Express 5 + TypeScript API. MongoDB/Mongoose is provisioned for future study-operations models; no domain data is connected or persisted in this milestone.

## Safety boundaries
- Zod validates runtime environment configuration.
- Helmet, explicit CORS, bounded JSON parsing and Pino redaction are enabled. Participant-like and credential fields are included in redaction paths.
- Health and platform metadata endpoints are public; study operations are not yet implemented.
- API errors use stable envelopes without stack traces.

## Clinical data boundary
The foundation is not an electronic data capture system, validated CTMS, medical device, clinical decision support tool, ethics approval workflow or regulatory compliance certification. Do not store real participant or patient information until privacy, access, retention, validation and regulatory requirements are designed and reviewed.
