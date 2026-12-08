# STUDYFLOW - Software Requirements Specification (M1)

## 1. Purpose
STUDYFLOW is a multi-user study-group and coursework platform. Staff publish courses and assignments, students enroll, collaborate in study groups and submit work, and administrators manage users and monitor the system.

## 2. Users and roles
| Role | Can do |
|---|---|
| **Student** (default on registration) | Browse and enroll in active courses, view assignments of enrolled courses, submit text/files, see grades and feedback, create/join study groups, receive notifications, see a personal dashboard. |
| **Staff** (tutor) | Everything a course owner needs: create/edit/delete own courses and assignments, view enrolled students, review and grade submissions, export CSV/PDF reports, see a teaching dashboard. |
| **Admin** | Manage all users (role, activation), see all courses and submissions, system-wide dashboard, reports for any course. |

Public registration can only create students. Roles above student are granted by an admin (or by the seed script).

## 3. Functional requirements
| ID | Requirement |
|---|---|
| FR-1 | Users can register, log in, and log out. Passwords are hashed (bcrypt). |
| FR-2 | The session uses a short-lived JWT access token and a rotating refresh token (HTTP-only cookie). Reuse of a rotated token revokes the session family. |
| FR-3 | The server enforces role permissions on every protected endpoint. |
| FR-4 | Staff manage courses (title, code, description, capacity, status). |
| FR-5 | Students enroll and leave courses; capacity and duplicate enrollment are enforced. |
| FR-6 | Staff manage assignments (due date, max score); enrolled students are notified of new ones. |
| FR-7 | Students submit text and/or one file (pdf, png, jpg, txt, zip, docx, max 5 MB); late submissions are flagged; resubmission is allowed until graded. |
| FR-8 | Staff grade submissions with score and feedback; the student is notified instantly. |
| FR-9 | Students and staff create study groups per course; students join/leave up to the group capacity. |
| FR-10 | Real-time notifications are pushed over WebSockets and stored; users can mark them read. |
| FR-11 | A background job reminds students of assignments due within 24 hours (in-app and email when SMTP is configured). |
| FR-12 | Role-specific dashboards show aggregated metrics as charts. |
| FR-13 | Lists support server-side pagination, filtering and sorting. |
| FR-14 | Staff/admin export grades (CSV) and student progress (PDF). |
| FR-15 | Admins list, filter, change roles of, and deactivate users. |

## 4. Non-functional requirements
- **Security:** OWASP Top 10 measures: input validation (zod), NoSQL-injection sanitization, XSS sanitization, strict CORS allow-list, Helmet headers, rate limiting, no secrets in Git, secure cookies, upload type/size limits.
- **Accessibility:** WCAG 2.1 AA target - labelled inputs, visible focus, skip link, live regions for errors, text alternatives for charts, contrast-checked palette, 44px touch targets.
- **Responsiveness:** layouts verified at 1440px, 768px and 375px widths.
- **Performance:** indexed queries on all frequent filters; pagination on every list.
- **Operability:** `/api/health` endpoint, structured JSON errors, seed script for demo data, CI on every push.

## 5. Constraints
Node.js 20+, MongoDB, React 18. Deployed over HTTPS with a managed cloud database.
