# TrialFlow

**Clinical research operations coordination platform.**

TrialFlow is designed for sponsors and research sites to coordinate study activities, site records, participant visit scheduling, protocol versions, task ownership and auditable administration.

## Current milestone
Milestone 1 establishes the TypeScript MERN foundation, API safety baseline, CI, container development setup and responsive research-operations shell. No real participant or patient records, clinical outcomes, EDC/CTMS integrations, ethics approvals or validated-regulated claims are represented.

## Stack
- React 19, TypeScript, Vite
- Node.js 22, Express 5, MongoDB/Mongoose
- Zod, Pino, Helmet, CORS, Vitest, Supertest
- Docker, Docker Compose, GitHub Actions

## Local development
1. Copy .env.example to .env.
2. Run npm install.
3. Start MongoDB (or docker compose up mongo -d).
4. Run npm run dev in apps/api and apps/web separately.
5. Run npm run typecheck, npm test, npm run build.

API defaults to http://localhost:4000; web defaults to http://localhost:5173.
