# Defense notes: questions every team member should be able to answer

Each student is questioned individually. Read the code behind each answer, not only the answer.

## Architecture
- **Draw the flow of one request** (browser -> React page -> `api.js` -> Express middleware chain -> route -> Mongoose -> MongoDB -> JSON back). Files: `client/src/api.js`, `server/src/app.js`, `server/src/routes/v1/*`.
- **Why a REST API under `/api/v1`?** Versioning lets the contract evolve without breaking old clients.
- **Where are errors handled?** One central handler in `server/src/middleware/error.js` maps validation, cast, duplicate-key and upload errors to correct HTTP codes.

## Authentication and security
- **How do passwords get stored?** bcrypt with a per-password salt (`routes/v1/auth.js`); only the hash is stored.
- **Access vs refresh token?** Access JWT lives 15 minutes in memory; the refresh token is random, stored hashed in the database and sent in an HTTP-only cookie. On every refresh it is **rotated**; presenting an old one again revokes the whole family (theft detection).
- **How is role-based access enforced?** `authenticate` loads the user from the database on every request, `authorize('staff','admin')` checks the role, and routes additionally check ownership (`services/access.js`). Hiding buttons in React is only cosmetic.
- **What stops NoSQL injection?** `express-mongo-sanitize` removes `$` keys and zod rejects non-string input. **XSS?** `xss` strips markup from all text and React escapes output. **Brute force?** Rate limiting, stricter on login/register.
- **Why can public registration not create admins?** The server ignores any role in the body and always creates a student.

## Database
- **Why MongoDB and references?** Flexible documents and simple relations; relations are ObjectId references, and `enrollments` is the join collection for the many-to-many student-course relation.
- **Which indexes exist and why?** See `docs/ERD.md` (unique email/code/enrollment/submission, compound indexes for lists, TTL on refresh tokens).
- **How do the dashboards get their numbers?** Aggregation pipelines in `routes/v1/dashboard.js` (`$group`, `$lookup`, `$bucket`).

## Features
- **WebSockets:** `services/socket.js` authenticates the socket with the access token and puts each user in a private room; `services/notify.js` saves the notification and emits to that room.
- **Uploads:** `multer` (memory, 5 MB, allowed extensions and MIME types) then `services/storage.js` (Cloudinary or local disk).
- **Background job:** `services/reminders.js` runs hourly with `node-cron`, finds assignments due in 24 h and notifies students who have not submitted.
- **Pagination:** `utils/pagination.js` - `page`/`limit` validated, `skip`/`limit` in the query, `meta` returned to the UI.

## Testing
- Backend tests (`server/tests`) use Jest + Supertest against an in-memory MongoDB. Frontend tests (`client/src/tests`) use Vitest. Be ready to run `npm test` and explain one test.

## Be ready to modify code live
Examples: add a field to the course model and show it in the catalogue, change a validation rule, add a filter to the submissions list, change who can access a route.
