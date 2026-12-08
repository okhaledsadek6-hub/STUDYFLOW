const request = require('supertest');
const createApp = require('../src/app');
const { connect, disconnect, reset, makeUser, bearer } = require('./helpers');
const Course = require('../src/models/Course');
const User = require('../src/models/User');

const app = createApp();

beforeAll(connect);
afterAll(disconnect);
beforeEach(reset);

const courseBody = { title: 'Web Engineering', code: 'CS301', description: 'Full stack' };

test('protected routes return 401 without a token', async () => {
  for (const url of ['/api/v1/courses', '/api/v1/submissions', '/api/v1/notifications', '/api/v1/dashboard/stats', '/api/v1/users']) {
    expect((await request(app).get(url)).status).toBe(401);
  }
});

test('a student cannot create a course (403)', async () => {
  const { token } = await makeUser('student');
  const res = await request(app).post('/api/v1/courses').set(bearer(token)).send(courseBody);
  expect(res.status).toBe(403);
});

test('staff can create a course and becomes its owner', async () => {
  const { token, user } = await makeUser('staff');
  const res = await request(app).post('/api/v1/courses').set(bearer(token)).send(courseBody);
  expect(res.status).toBe(201);
  expect(String(res.body.course.owner)).toBe(String(user._id));
  expect(res.body.course.code).toBe('CS301');
});

test('a duplicate course code returns 409', async () => {
  const { token } = await makeUser('staff');
  await request(app).post('/api/v1/courses').set(bearer(token)).send(courseBody);
  const res = await request(app).post('/api/v1/courses').set(bearer(token)).send(courseBody);
  expect(res.status).toBe(409);
});

test('staff cannot edit or delete another staff member\'s course', async () => {
  const owner = await makeUser('staff');
  const other = await makeUser('staff');
  const course = await Course.create({ ...courseBody, owner: owner.user._id });
  expect((await request(app).patch(`/api/v1/courses/${course._id}`).set(bearer(other.token)).send({ title: 'Hacked title' })).status).toBe(403);
  expect((await request(app).delete(`/api/v1/courses/${course._id}`).set(bearer(other.token))).status).toBe(403);
  expect((await request(app).patch(`/api/v1/courses/${course._id}`).set(bearer(owner.token)).send({ title: 'New title' })).status).toBe(200);
});

test('only admins can list users, with pagination and role filter', async () => {
  const admin = await makeUser('admin');
  const student = await makeUser('student');
  await Promise.all([makeUser('student'), makeUser('student'), makeUser('staff')]);
  expect((await request(app).get('/api/v1/users').set(bearer(student.token))).status).toBe(403);

  const page1 = await request(app).get('/api/v1/users?limit=2&page=1').set(bearer(admin.token));
  expect(page1.status).toBe(200);
  expect(page1.body.data).toHaveLength(2);
  expect(page1.body.meta).toMatchObject({ page: 1, limit: 2, total: 5, totalPages: 3 });

  const staffOnly = await request(app).get('/api/v1/users?role=staff').set(bearer(admin.token));
  expect(staffOnly.body.meta.total).toBe(1);
});

test('an admin can change a role, but not their own', async () => {
  const admin = await makeUser('admin');
  const student = await makeUser('student');
  const ok = await request(app).patch(`/api/v1/users/${student.user._id}`).set(bearer(admin.token)).send({ role: 'staff' });
  expect(ok.status).toBe(200);
  expect((await User.findById(student.user._id)).role).toBe('staff');
  const self = await request(app).patch(`/api/v1/users/${admin.user._id}`).set(bearer(admin.token)).send({ role: 'student' });
  expect(self.status).toBe(400);
});

test('a deactivated user\'s existing token stops working immediately', async () => {
  const { token, user } = await makeUser('student');
  await User.updateOne({ _id: user._id }, { active: false });
  expect((await request(app).get('/api/v1/auth/me').set(bearer(token))).status).toBe(401);
});

test('an invalid id returns 400, not a server error', async () => {
  const { token } = await makeUser('student');
  expect((await request(app).get('/api/v1/courses/not-an-id').set(bearer(token))).status).toBe(400);
});
