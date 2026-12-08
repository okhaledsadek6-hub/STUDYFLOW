# Low-fidelity wireframes

## Login / Register
```
+------------------------------+
|        STUDYFLOW             |
|  Log in                      |
|  Email    [________________] |
|  Password [________________] |
|  [        Log in          ]  |
|  No account? Register        |
+------------------------------+
```

## Dashboard (all roles; content differs)
```
+--------------------------------------------------------------+
| STUDYFLOW  Dashboard Courses Submissions Groups   [Alerts 2] |
+--------------------------------------------------------------+
| Hello, Sara.                                                 |
| [Courses 4] [Students 31] [Awaiting grading 7] [Graded 40]   |
| +----------------------+  +-------------------------------+  |
| | Submissions / day    |  | Average grade by course (bar) |  |
| |  (line chart)        |  |                               |  |
| +----------------------+  +-------------------------------+  |
| +----------------------+  Student view adds: Upcoming list   |
| | Grade distribution   |                                     |
| +----------------------+                                     |
+--------------------------------------------------------------+
```

## Courses
```
| Search [_______] Show [All v] Status [Any v] Sort [Newest v] |
| +-----------+ +-----------+ +-----------+                    |
| | CS301     | | CS320     | | CS340     |   (cards)          |
| | Title     | | Title     | | Title     |                    |
| | 12/40  [Enroll]                                            |
| +-----------+ +-----------+ +-----------+                    |
|        [Previous]  Page 1 of 3  [Next]                       |
```

## Course detail
```
| < All courses                                                |
| CS301 - Web Engineering   Taught by Dr. Hassan               |
| [+ New assignment]  (staff only)                             |
| Assignment card: title, due, [Submit work] / status + score  |
| Enrolled students table (staff only)                         |
```

## Submissions (staff)
```
| Course [v] Status [v] Timing [v]                             |
| Student | Assignment | Submitted | Status | Score | [__][Grade]|
```

## Mobile (375px)
Navigation wraps under the logo, cards become a single column, tables scroll horizontally, stat tiles use two columns, charts stack vertically.
