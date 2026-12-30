<h1 align="center">Jottr</h1>

<p align="center">AI-powered notes — capture anything, and summarize it on demand.</p>

<p align="center">
  <a href="https://jottr.app"><strong>jottr.app »</strong></a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white">
  <img alt="Node" src="https://img.shields.io/badge/Node-26-5fa04e?logo=nodedotjs&logoColor=white">
  <img alt="CI" src="https://github.com/malharmorey/Jottr/actions/workflows/ci.yml/badge.svg?branch=main">
</p>

[![Netlify Status](https://api.netlify.com/api/v1/badges/1c84bcb9-33d2-4ab2-ba93-ba58b0aecf96/deploy-status)](https://app.netlify.com/projects/jottr-app/deploys)

---

## Overview

Jottr is an open-source, cross-platform note app that helps you capture thoughts, reminders, loose ideas etc and get AI-written summary on demand.

<p align="center">
  <img src="docs/preview.png" alt="Jottr on desktop and mobile" width="820">
</p>

## Tech stack

**Language** — TypeScript, strict, in the client and the server

**Frontend** — Vite · React · React Router · TanStack Query · Zustand · Tailwind CSS · Radix UI

**Backend** — Node · Express · Mongoose (MongoDB) · bcrypt · Helmet · express-rate-limit · express-validator

**AI** — Anthropic Claude (Haiku 5.5)

**Testing** — Vitest · React Testing Library · Supertest · Playwright

**Hosting** — Netlify (client) · Google Cloud Run (API) · MongoDB Atlas (data)

## Architecture

```
client/                          server/
  React SPA (Vite)                 Express REST API
  ├─ TanStack Query  ──HTTP──►     ├─ routes/       (auth, notes)
  │   optimistic cache             ├─ middleware/   (login check)
  ├─ Zustand  (alerts, modals)     ├─ models/       (Mongoose schemas)
  └─ Radix + Tailwind UI           └─ lib/          (AI summary, quota, validation)
                                        │
                                   MongoDB
```

## Typical workflow

1. **Sign up / log in** — the server starts a login and sets a secure cookie. One login works in all tabs.
2. **Write a note** — added optimistically, persisted to MongoDB Atlas.
3. **Find a note** — the list loads 20 at a time as you scroll, and the search bar matches titles as you type.
4. **Summarize** — `POST /api/notes/summarize/:id` runs rate-limit → login check → ownership check → daily quota → PII redaction → the AI model, and returns the summary.
5. **Edit or delete** — both optimistic; delete holds a 10-second undo before it commits.

## Getting started

### Prerequisites

- Node 26.15.1 (see `.nvmrc`)
- A MongoDB connection (Atlas or local)
- An Anthropic API key

### Environment variables

`server/.env`

```
MONGO_USERNAME=...
MONGO_PASSWORD=...
MONGO_CLUSTER=...
MONGO_DBNAME=...
CLIENT_ORIGIN=http://localhost:5173
ANTHROPIC_API_KEY=...
```

### Install and run

```bash
# install dependencies
cd client && npm install
cd ../server && npm install

# run both from the repo root (client on :5173, API on :8080)
npm run dev
```

### Scripts (client)

```bash
npm run dev          # start the dev server
npm run build        # production build → dist/
npm run typecheck    # check the types
npm run test:run     # run the test suite once
npm run coverage     # tests with a coverage report
```

In the root, `npm run lint` checks all code with Oxlint, and `npm test --prefix e2e` runs the browser tests.

`server/` has the same `build`, `typecheck`, `test:run`, and `coverage` scripts — routes are tested with Supertest against an in-memory MongoDB, with the AI call mocked.

## Deployment

- **Client** → Netlify. Build `npm run build`, publish `dist/`, Node 26. The rules for pages and for `/api` are in `netlify.toml`.
- **API** → Google Cloud Run, with the runtime environment variables above set on the service. Set the same `PROXY_SECRET` in Netlify and on the service. Local work does not need it.
- **Data** → MongoDB Atlas.

## License

MIT License
