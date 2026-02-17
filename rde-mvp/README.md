# rde-mvp

Minimal MVP scaffold using **Next.js (App Router) + TypeScript + Prisma**.

## Tech stack
- Next.js
- TypeScript
- Prisma
- PostgreSQL (local development via Docker Compose)

## Folder structure

```txt
rde-mvp/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/           # Next.js app router entry points
│   ├── components/    # Shared UI components (empty for now)
│   ├── features/      # Feature modules (empty for now)
│   ├── lib/           # Shared utilities (Prisma client here)
│   └── server/        # Server-side services/domain logic (empty for now)
├── docker-compose.yml # Local PostgreSQL service
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

## Local run

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start local PostgreSQL:
   ```bash
   docker compose up -d
   ```
3. Create environment file:
   ```bash
   cp .env.example .env
   ```
4. Run Prisma migrations:
   ```bash
   npx prisma migrate dev
   ```
5. Generate Prisma client:
   ```bash
   npm run prisma:generate
   ```
6. Seed baseline data:
   ```bash
   npx prisma db seed
   ```
7. Start development server:
   ```bash
   npm run dev
   ```
8. Open the app in your browser:
   - http://localhost:3000

## Local database details
- Host: `localhost`
- Port: `5432`
- Database: `rde_mvp`
- Username: `rde_user`
- Password: `rde_password`

## Notes
- No UI has been built yet beyond a minimal home page health message.
- PostgreSQL is configured for local MVP development using Docker Compose.

## Seeded baseline data
- 1 program: `IQRM RDE Program`
- 2 projects: `Project Alpha`, `Project Beta`
- 12 parameter templates (8 performance, 4 stoppage)
- Project parameter instantiation for both projects, including disabled parameters
- 8 weekly periods
- 1 draft submission with values for 6 parameters

## REST API endpoints
All endpoints are implemented as Next.js App Router route handlers and return JSON.

- `GET /api/programs`
- `POST /api/programs`
- `GET /api/projects`
- `POST /api/projects`
- `POST /api/programs/{programId}/projects/{projectId}`
- `GET /api/programs/{programId}/templates`
- `POST /api/programs/{programId}/templates`
- `PATCH /api/templates/{templateId}/retire`
- `GET /api/projects/{projectId}/parameters`
- `PATCH /api/projects/{projectId}/parameters/{projectParameterId}/toggle`
- `GET /api/programs/{programId}/periods`
- `POST /api/programs/{programId}/periods`
- `POST /api/projects/{projectId}/periods/{periodId}/submission`
- `GET /api/submissions/{submissionId}`
- `POST /api/submissions/{submissionId}/save`
- `POST /api/submissions/{submissionId}/submit`
- `POST /api/submissions/{submissionId}/lock`
- `GET /api/projects/{projectId}/procurement-items`
- `POST /api/projects/{projectId}/procurement-items`
- `PATCH /api/procurement-items/{procurementItemId}`
- `GET /api/submissions/{submissionId}/procurement-updates`
- `POST /api/submissions/{submissionId}/procurement-updates/save`

Validation failures return HTTP `400` with a JSON body:

```json
{ "message": "<clear validation error>" }
```

Submission value validation errors from `/api/submissions/{submissionId}/save` return a structured list:

```json
{
  "message": "Submission value validation failed.",
  "errors": [
    { "rowIndex": 0, "projectParameterId": 12, "errors": ["..."] }
  ]
}
```


Procurement rules:
- Default procurement item listing returns only critical items (`is_critical=true`).
- Use `?includeAll=true` to return all procurement items for a project.
- Procurement updates cannot be edited when a submission is `locked`.

### Submission workflow quick check (curl script)
Run this after `npm run dev` with seeded data:

```bash
./scripts/submission-workflow.sh
```

Optional env vars:
- `BASE_URL` (default `http://localhost:3000`)
- `PROJECT_ID` (default `1`)
- `PERIOD_ID` (default `1`)

## Procurement tracking schema
- `procurement_items`: project-level register with unique `item_code` per project.
- `submission_procurement_updates`: per-submission procurement status updates with unique `(submission_id, procurement_item_id)`.

## UI pages
- `/programs` (list, create)
- `/projects` (list, create, assign project to program)
- `/programs/[id]/templates` (list, add, retire)
- `/projects/[id]/parameters` (toggle active/disabled)
- `/programs/[id]/periods` (create weekly/monthly periods)

- `/projects/[projectId]/periods/[periodId]/update` (create/load submission, edit rows, save/submit/lock)

- Procurement tab in project-period update page shows critical items, baseline vs last-period forecast, and allows update save.

- `/projects/[projectId]/periods/[periodId]/summary` (current vs previous summary with missing-data messaging)
