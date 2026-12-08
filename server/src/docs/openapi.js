// OpenAPI 3.0 description of the API, served at /api/v1/openapi.json and rendered at /api/docs.
// Entries: [method, path, summary, tag, auth, roles]
const ops = [
  ['post', '/auth/register', 'Register a student account', 'Auth', false, ''],
  ['post', '/auth/login', 'Log in (returns access token, sets refresh cookie)', 'Auth', false, ''],
  ['post', '/auth/refresh', 'Rotate the refresh token and get a new access token', 'Auth', false, ''],
  ['post', '/auth/logout', 'Revoke the refresh token', 'Auth', false, ''],
  ['get', '/auth/me', 'Current user', 'Auth', true, 'any'],
  ['get', '/users', 'List users (paginated, filter by role/active/q)', 'Users', true, 'admin'],
  ['patch', '/users/{id}', 'Change a user role or active flag', 'Users', true, 'admin'],
  ['get', '/courses', 'List courses (paginated, filter by q/status/mine, sort)', 'Courses', true, 'any'],
  ['post', '/courses', 'Create a course', 'Courses', true, 'staff, admin'],
  ['get', '/courses/{id}', 'Course details', 'Courses', true, 'any'],
  ['patch', '/courses/{id}', 'Update a course', 'Courses', true, 'owner, admin'],
  ['delete', '/courses/{id}', 'Delete a course and its content', 'Courses', true, 'owner, admin'],
  ['post', '/courses/{id}/enroll', 'Enroll in a course', 'Courses', true, 'student'],
  ['delete', '/courses/{id}/enroll', 'Leave a course', 'Courses', true, 'student'],
  ['get', '/courses/{id}/students', 'Enrolled students (paginated)', 'Courses', true, 'owner, admin'],
  ['get', '/assignments', 'List assignments of a course (courseId required)', 'Assignments', true, 'enrolled, owner, admin'],
  ['post', '/assignments', 'Create an assignment (notifies students)', 'Assignments', true, 'owner, admin'],
  ['patch', '/assignments/{id}', 'Update an assignment', 'Assignments', true, 'owner, admin'],
  ['delete', '/assignments/{id}', 'Delete an assignment', 'Assignments', true, 'owner, admin'],
  ['post', '/submissions', 'Submit text and/or a file (multipart/form-data)', 'Submissions', true, 'student'],
  ['get', '/submissions', 'List submissions (scoped by role; filter status/course/late)', 'Submissions', true, 'any'],
  ['patch', '/submissions/{id}/grade', 'Grade a submission (notifies the student)', 'Submissions', true, 'owner, admin'],
  ['get', '/groups', 'List study groups', 'Groups', true, 'any'],
  ['post', '/groups', 'Create a study group', 'Groups', true, 'student, staff'],
  ['post', '/groups/{id}/join', 'Join a study group', 'Groups', true, 'student'],
  ['post', '/groups/{id}/leave', 'Leave a study group', 'Groups', true, 'any'],
  ['delete', '/groups/{id}', 'Delete a study group', 'Groups', true, 'owner, admin'],
  ['get', '/notifications', 'List my notifications', 'Notifications', true, 'any'],
  ['patch', '/notifications/read-all', 'Mark all as read', 'Notifications', true, 'any'],
  ['patch', '/notifications/{id}/read', 'Mark one as read', 'Notifications', true, 'any'],
  ['get', '/dashboard/stats', 'Role-specific aggregated metrics for charts', 'Dashboard', true, 'any'],
  ['get', '/reports/grades.csv', 'Export grades as CSV (courseId)', 'Reports', true, 'owner, admin'],
  ['get', '/reports/progress.pdf', 'Export student progress as PDF (courseId)', 'Reports', true, 'owner, admin']
];

const paths = {};
for (const [method, p, summary, tag, auth, roles] of ops) {
  const params = [];
  if (p.includes('{id}')) params.push({ name: 'id', in: 'path', required: true, schema: { type: 'string' } });
  if (method === 'get' && !p.includes('{id}') && !p.startsWith('/auth')) {
    params.push({ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } });
  }
  (paths[p] = paths[p] || {})[method] = {
    tags: [tag], summary: roles ? `${summary} [roles: ${roles}]` : summary, parameters: params,
    ...(auth ? { security: [{ bearerAuth: [] }] } : {}),
    responses: { 200: { description: 'OK' }, 400: { description: 'Validation error' }, 401: { description: 'Not authenticated' }, 403: { description: 'Forbidden' }, 404: { description: 'Not found' } }
  };
}

module.exports = {
  openapi: '3.0.3',
  info: { title: 'STUDYFLOW API', version: '2.0.0', description: 'Study-group platform: courses, assignments, submissions, groups, notifications. All routes live under /api/v1. Errors use { status: "error", message, details? }.' },
  servers: [{ url: '/api/v1' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths
};
