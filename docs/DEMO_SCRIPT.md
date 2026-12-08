# Demo script (about 8 minutes)

Before the slot: MongoDB running, `npm run db:import` done, `npm start` running, browser open on http://localhost:5000 with three profiles/windows ready (admin, staff, student). Keep the README test accounts handy.

1. **Login and validation (30 s).** Type an invalid email on the login page to show live validation. Log in as **student@studyflow.dev**.
2. **Student dashboard (45 s).** Point out the numbers and charts (all computed from MongoDB with aggregation queries) and the upcoming deadlines.
3. **Courses (45 s).** Search, filter, sort, paginate. Enroll in a course that is not enrolled yet.
4. **Submit work (60 s).** Open a course, pick an assignment, submit a text answer and attach a small `.txt` or `.pdf` file.
5. **Live notification (60 s).** In a second window log in as **staff@studyflow.dev**: the submission alert appears instantly (WebSocket). Open **Submissions**, grade it with a score and feedback.
6. **Back to the student window (30 s).** The grade notification arrives instantly; show the score on the course page.
7. **Study groups (30 s).** Create a group, then show join/leave and the member limit.
8. **Staff tools (45 s).** Create a new assignment, open **Reports** and download the CSV and PDF.
9. **Admin (45 s).** Log in as **admin@studyflow.dev**: system dashboard, **Users** page - change a role, deactivate and reactivate an account.
10. **Security and quality (60 s).** As the student, open `/admin/users` (access denied page). Show `http://localhost:5000/api/docs` (Swagger) and `/api/health`. Mention the automated tests (`npm test`).
11. **Database (30 s).** Show the data in MongoDB Compass or the `database/` folder.

Tip: run `npm run db:import` right before the demo so the data is in its original state.
