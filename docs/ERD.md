# Entity-Relationship Diagram

Eight MongoDB collections. `Enrollment` is the join collection for the many-to-many relation between students and courses; `StudyGroup.members` is a second many-to-many relation between users and groups.

```mermaid
erDiagram
    USER ||--o{ COURSE : "owns (staff/admin)"
    USER ||--o{ ENROLLMENT : "has"
    COURSE ||--o{ ENROLLMENT : "has"
    COURSE ||--o{ ASSIGNMENT : "contains"
    ASSIGNMENT ||--o{ SUBMISSION : "receives"
    USER ||--o{ SUBMISSION : "submits (student)"
    COURSE ||--o{ STUDYGROUP : "hosts"
    USER }o--o{ STUDYGROUP : "member of"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ REFRESHTOKEN : "owns"

    USER { ObjectId _id string name string email UNIQUE string passwordHash string role bool active }
    COURSE { ObjectId _id string title string code UNIQUE ObjectId owner string status int capacity }
    ENROLLMENT { ObjectId user ObjectId course string status "UNIQUE(user,course)" }
    ASSIGNMENT { ObjectId course string title date dueDate int maxScore bool reminderSent }
    SUBMISSION { ObjectId assignment ObjectId student ObjectId course string text string fileUrl bool late string status number score "UNIQUE(assignment,student)" }
    STUDYGROUP { ObjectId course ObjectId owner ObjectId[] members int maxMembers }
    NOTIFICATION { ObjectId user string type string message bool read }
    REFRESHTOKEN { ObjectId user string tokenHash UNIQUE string family date expiresAt "TTL index" }
```

## Indexes
| Collection | Index | Why |
|---|---|---|
| User | `email` unique, `role` | login, admin filter |
| Course | `code` unique, `owner`, `{status, createdAt}` | catalog and "my courses" |
| Enrollment | `{user, course}` unique, `{course, status}` | no duplicate enrollment, roster counts |
| Assignment | `{course, dueDate}`, `{dueDate, reminderSent}` | course timeline, reminder job |
| Submission | `{assignment, student}` unique, `{course, status}`, `{student, submittedAt}` | one per student, grading queue, student history |
| StudyGroup | `course`, `members` | group lists |
| Notification | `{user, read, createdAt}` | unread feed |
| RefreshToken | `tokenHash` unique, `family`, TTL on `expiresAt` | rotation and automatic cleanup |

## Integrity rules
- Schema validation through Mongoose (types, enums, lengths) plus zod validation at the API boundary.
- Deleting a course cascades to its enrollments, assignments, submissions and groups.
- Score cannot exceed the assignment's `maxScore`; a graded submission is locked.
