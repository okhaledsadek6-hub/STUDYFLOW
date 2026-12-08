# Database folder

MongoDB export of the STUDYFLOW demo database (one JSON file per collection, MongoDB Extended JSON).

| File | Collection | Content |
|---|---|---|
| users.json | users | 1 admin, 2 staff, 12 students |
| courses.json | courses | 5 courses (4 active, 1 draft) |
| enrollments.json | enrollments | student-course links (many-to-many) |
| assignments.json | assignments | 4 per active course |
| submissions.json | submissions | graded and pending work |
| studygroups.json | studygroups | 3 groups |
| notifications.json | notifications | sample alerts |
| refreshtokens.json | refreshtokens | empty (created at login) |

## Load it
From the `server` folder (MongoDB must be running, `.env` configured):

```
npm run db:import
```

This empties those collections and loads the files. Users in `users.json` carry a `demoPassword`; the import script hashes it with bcrypt and stores only the hash, so no plain-text passwords end up in the database.

Alternative with the MongoDB tools: `mongoimport --db studyflow --collection courses --jsonArray --file courses.json` for each file (users need the script because of the password hashing).

## Re-export
`npm run db:export` writes the current database (with real password hashes) back into this folder.

Dates in the files are fixed to the day this export was made. To get demo data relative to today, run `npm run seed` instead.
