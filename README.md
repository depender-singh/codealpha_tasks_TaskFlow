# codealpha_tasks_TaskFlow

TaskFlow is a premium collaborative project management workspace built for CodeAlpha Internship Task 3. It combines a focused dashboard, project directory, task detail drawer, calendar, team workload, reports, inbox, and workspace settings.

## What is included

- Responsive TaskFlow dashboard with light and dark themes.
- Demo mode with interconnected task, project, team, calendar, inbox, and report views.
- Task creation, completion, priority updates, comments, archive actions, search, and local persistence for demo work.
- Supabase Auth-ready sign-in and registration screen.
- Supabase PostgreSQL schema with workspace and project membership RLS.
- Express API with Helmet, CORS, rate limiting, Zod validation, authenticated CRUD routes, and dashboard/search endpoints.
- Socket.IO server with authenticated user rooms and room join/leave events.

## Run locally

```bash
npm ci
npm run dev
```

The browser app uses port 5173 and the API uses port 5000. Set `VITE_DEMO_MODE=true` for the local demo. To use live authentication and the API, provide the variables in `.env.example` and set `VITE_DEMO_MODE=false`.

## Database

The TaskFlow core migration is applied to the provisioned Supabase project. It creates profiles, workspaces, members, projects, board columns, tasks, assignees, subtasks, comments, notifications, activity logs, milestones, favorites, settings, indexes, timestamp triggers, profile creation, and membership-aware RLS policies.

Supabase email/password authentication must be enabled for the live sign-in flow. Keep service-role credentials server-side only. Project attachments and avatars should use private Supabase Storage buckets with signed URLs when those flows are enabled.

## Commands

- `npm run dev` — client and API together
- `npm run dev:client` — Vite client
- `npm run dev:server` — Express and Socket.IO API
- `npm run lint` — lint source files
- `npm run typecheck` — type-check client and server
- `npm run build` — build the browser app
- `npm run build:server` — compile the API
- `npm run seed` — guarded demo seed command; requires `SEED_TARGET=demo`
- `npm run test` — test placeholder until the integration test suite is added

## API surface

The API is under `/api`: health, profile, workspaces, projects, tasks, comments, notifications, dashboard, and search. Protected routes require a Supabase access token in the `Authorization: Bearer` header.

## Deployment notes

Deploy the browser build to Vercel and the Express server to Render. Set the client API and Socket.IO URLs to the Render service. Configure the Supabase redirect URLs for the deployed client. Configure a scheduler before enabling deadline reminders; the current server does not claim to run scheduled reminders automatically.

## Known limitations

The preview intentionally opens in an explicit Demo workspace so the product can be explored without credentials. The live API foundation and database model are included, while the remaining production work is connecting every page to live queries, completing private storage upload flows, and adding the automated multi-user test suite.
