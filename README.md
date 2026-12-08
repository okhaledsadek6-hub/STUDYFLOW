
# STUDYFLOW
Student Study Planner

# STUDYFLOW - Study-Group & Coursework Platform

Full-stack web application: **staff** publish courses and assignments, **students** enroll, collaborate in study groups and submit work, and **admins** manage users and monitor the platform.

**Stack:** React (front-end) - Node.js/Express REST API + WebSockets (back-end) - MongoDB (database).

## Test accounts
Password for every account: **`Password123`**

| Role | Email | What to try |
|---|---|---|
| Admin | `admin@studyflow.dev` | Users page (change roles, deactivate), system dashboard |
| Staff | `staff@studyflow.dev` | Courses CS301/CS320, create assignments, grade submissions, reports |
| Student | `student@studyflow.dev` | Enroll, submit work (text or file), study groups, grades |

More students: `mona.adel@studyflow.dev`, `youssef.ali@studyflow.dev`, ... (same password). A second staff member: `omar.khalil@studyflow.dev`. Public registration always creates a *student*.

## How to run the project (on a laptop)

**You need:** Node.js 20 or newer, and MongoDB running locally (MongoDB Community Server on the default port 27017). A free MongoDB Atlas cluster also works: put its connection string in `MONGO_URI`.

```bash
# 1. Back-end setup
cd server
cp .env.example .env          # Windows: copy .env.example .env   (defaults work with local MongoDB)
npm install

# 2. Load the sample data into the database (from ../database/*.json)
npm run db:import

# 3. Build the front-end once, then start everything on one port
cd ../client
npm install
npm run build
cd ../server
npm start                     # open http://localhost:5000
```

Open **http://localhost:5000** and log in with a test account above.

*Development mode (two terminals, hot reload):* `cd server && npm run dev` and `cd client && npm run dev`, then open http://localhost:5173.

### Database
The `database/` folder contains the exported database (one JSON file per collection, see `database/README.md`). `npm run db:import` loads it; `npm run db:export` writes the current database back. `npm run seed` instead generates fresh demo data with dates relative to today.

### Troubleshooting
- *"MONGO_URI is not set" / connection refused:* start MongoDB, check `server/.env`.
- *Login says incorrect password after changing data:* run `npm run db:import` again.
- *Port 5000 busy:* change `PORT` in `server/.env`.
- *Uploads:* without a Cloudinary key, files are stored in `server/uploads/` (fine for the demo).

## Features
- **Auth & RBAC:** bcrypt-hashed passwords, 15-minute JWT access tokens, rotating refresh tokens in HTTP-only cookies with reuse detection, three roles enforced by backend middleware.
- **Courses, enrollment, assignments, submissions, grading** with deadlines, late flags, capacity limits and feedback.
- **Study groups** (many-to-many members) per course.
- **Advanced workflows (4):**
  1. **WebSocket notifications** (socket.io) - instant alerts when assignments are posted, work is submitted, or a grade is entered.
  2. **Cloud file uploads** - assignment attachments via Cloudinary (local disk fallback for development).
  3. **Background jobs** - hourly node-cron job reminds students of assignments due within 24 h (in-app + email via SMTP).
  4. **Reports** - grades as CSV and progress as PDF.
- **Dashboards** with charts for each role (aggregation pipelines), server-side pagination, multi-criteria filtering and sorting, real-time form validation.
- **Accessibility & responsive design:** 1440 / 768 / 375 px layouts, skip link, labelled forms, live regions, chart data tables for screen readers, visible focus, AA-contrast palette.

## Architecture
```mermaid
flowchart LR
    B[Browser - React SPA] -- HTTPS REST /api/v1 + cookies --> API[Express API]
    B -- WebSocket socket.io --> API
    API --> DB[(MongoDB Atlas)]
    API --> CL[Cloudinary - file storage]
    API --> SMTP[SMTP - reminder emails]
    CRON[node-cron reminder job] --> API
    CI[GitHub Actions CI] -. tests + build on push .-> REPO[(Git repo)]
    REPO -. auto-deploy on push to main .-> HOST[Cloud hosts]
```

```
client/   React 18 + Vite + React Router + Recharts (components, route guards, hooks)
server/   Express API
  src/routes/v1/*   REST endpoints (/api/v1)
  src/models/*      8 Mongoose collections
  src/middleware/*  auth + RBAC, validation (zod), sanitization, rate limit, upload, central error handler
  src/services/*    notifications, sockets, storage, mail, reminder job
  tests/            Jest + Supertest + in-memory MongoDB
docs/     SRS, ERD, wireframes
```
See [`docs/ERD.md`](docs/ERD.md) for the data model (8 collections, 2 many-to-many relations), [`docs/SRS.md`](docs/SRS.md) and [`docs/WIREFRAMES.md`](docs/WIREFRAMES.md).

## Tests
```bash
cd server && npm test       # ~50 integration/unit tests (Jest, Supertest, mongodb-memory-server)
cd client && npm test       # component + validator tests (Vitest, Testing Library)
```
The first server test run downloads a MongoDB binary for the in-memory database. CI (`.github/workflows/ci.yml`) runs both suites and the production build on every push and pull request.

## Environment variables (server)
| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string (required) |
| `JWT_SECRET` | Signing secret, 16+ characters (required) |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins (e.g. `https://studyflow.example.com`) |
| `COOKIE_SAMESITE` | `lax` (default) or `none` when frontend and API are on different sites |
| `CLOUDINARY_URL` | Enables cloud uploads (`cloudinary://key:secret@cloud`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Enables reminder emails (otherwise logged) |
| `RATE_LIMIT_MAX`, `AUTH_RATE_MAX` | Request limits per 15 minutes (defaults 300 / 20) |

Frontend: `VITE_API_URL` = deployed API origin (empty in development). **Never commit `.env` files.**

## Deployment
- **API:** needs a long-running Node host (WebSockets and the cron job do not work on serverless functions). A `Dockerfile` is included in `server/`. Set the environment variables above; the health check is `GET /api/health`.
- **Database:** MongoDB Atlas (allow the host's IPs in Network Access).
- **Frontend:** build with `npm run build` (output `client/dist`) on any static host (Vercel, Netlify, Render Static, ...), with `VITE_API_URL` set to the API URL.
- **Cookies across domains:** if the frontend and API are on different sites, set `COOKIE_SAMESITE=none` and `CORS_ORIGIN` to the frontend URL. Hosting both under one registrable domain (e.g. `app.example.com` and `api.example.com`) avoids third-party-cookie problems in Safari.
- **CI/CD:** enable auto-deploy from the `main` branch on both hosts; GitHub Actions validates every push.
- After the first deploy run the seed once: `npm run seed -- --force` (it wipes existing data).

## API overview (`/api/v1`)
Full OpenAPI description: `GET /api/v1/openapi.json`, UI at `/api/docs`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Users (admin) | `GET /users`, `PATCH /users/:id` |
| Courses | `GET/POST /courses`, `GET/PATCH/DELETE /courses/:id`, `POST/DELETE /courses/:id/enroll`, `GET /courses/:id/students` |
| Assignments | `GET/POST /assignments`, `PATCH/DELETE /assignments/:id` |
| Submissions | `POST /submissions` (multipart), `GET /submissions`, `PATCH /submissions/:id/grade` |
| Groups | `GET/POST /groups`, `POST /groups/:id/join`, `/leave`, `DELETE /groups/:id` |
| Notifications | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read` |
| Dashboard / Reports | `GET /dashboard/stats`, `GET /reports/grades.csv`, `GET /reports/progress.pdf` |
| Health | `GET /api/health` |

Errors always look like `{ "status": "error", "message": "...", "details": [...] }` with correct HTTP codes (400, 401, 403, 404, 409, 413, 429, 500).

## Security measures
Salted bcrypt hashes - rotating refresh tokens with reuse detection - server-side RBAC on every route - zod input validation - NoSQL-injection sanitization (`express-mongo-sanitize`) - HTML/XSS stripping of all text input - strict CORS allow-list - Helmet security headers - rate limiting (global and stricter on login/register) - upload type/size limits with `nosniff` and forced download - CSV formula-injection guard - secrets only in environment variables.

