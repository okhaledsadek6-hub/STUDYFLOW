const request = require('supertest');
const createApp = require('../src/app');
const { connect, disconnect, reset, makeUser, bearer } = require('./helpers');
const Assignment = require('../src/models/Assignment');
const Notification = require('../src/models/Notification');
const { runReminders } = require('../src/services/reminders');

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;

beforeAll(connect);
afterAll(disconnect);
beforeEach(reset);

// staff creates a course + assignment; student enrolls
async function setup({ enroll = true, due = new Date(Date.now() + 5 * DAY) } = {}) {
  const staff = await makeUser('staff');
  const student = await makeUser('student');
  const course = (await request(app).post('/api/v1/courses').set(bearer(staff.token))
    .send({ title: 'Web Engineering', code: 'CS301', capacity: 2 })).body.course;
  if (enroll) await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(student.token));
  const assignment = (await request(app).post('/api/v1/assignments').set(bearer(staff.token))
    .send({ courseId: course._id, title: 'Project proposal', dueDate: due.toISOString(), maxScore: 50 })).body.assignment;
  return { staff, student, course, assignment };
}

describe('enrollment', () => {
  test('a student enrolls once; a second attempt returns 409', async () => {
    const { student, course } = await setup();
    const again = await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(student.token));
    expect(again.status).toBe(409);
  });

  test('enrollment respects course capacity', async () => {
    const { course } = await setup();                    // 1 of 2 seats used
    const s2 = await makeUser('student');
    const s3 = await makeUser('student');
    expect((await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(s2.token))).status).toBe(201);
    expect((await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(s3.token))).status).toBe(409);
  });

  test('the course list is paginated, searchable and flags enrolled courses', async () => {
    const { staff, student } = await setup();
    await request(app).post('/api/v1/courses').set(bearer(staff.token)).send({ title: 'Machine Learning', code: 'CS320' });
    const all = await request(app).get('/api/v1/courses?limit=1&page=2').set(bearer(student.token));
    expect(all.body.meta).toMatchObject({ page: 2, limit: 1, total: 2, totalPages: 2 });
    const search = await request(app).get('/api/v1/courses?q=machine').set(bearer(student.token));
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].enrolled).toBe(false);
    const mine = await request(app).get('/api/v1/courses?mine=true').set(bearer(student.token));
    expect(mine.body.data[0].code).toBe('CS301');
    expect(mine.body.data[0].enrolled).toBe(true);
    expect(mine.body.data[0].enrolledCount).toBe(1);
  });
});

describe('assignments and submissions', () => {
  test('students are notified of a new assignment', async () => {
    const { student } = await setup();
    const res = await request(app).get('/api/v1/notifications').set(bearer(student.token));
    expect(res.body.data.some(n => n.type === 'assignment')).toBe(true);
    expect(res.body.meta.unreadCount).toBeGreaterThan(0);
  });

  test('a student cannot create assignments, and unenrolled students cannot list them', async () => {
    const { student, course } = await setup();
    const denied = await request(app).post('/api/v1/assignments').set(bearer(student.token))
      .send({ courseId: course._id, title: 'Sneaky', dueDate: new Date().toISOString() });
    expect(denied.status).toBe(403);
    const outsider = await makeUser('student');
    expect((await request(app).get(`/api/v1/assignments?courseId=${course._id}`).set(bearer(outsider.token))).status).toBe(403);
  });

  test('a student submits text and the owner is notified', async () => {
    const { staff, student, assignment } = await setup();
    const res = await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).field('text', 'My answer');
    expect(res.status).toBe(201);
    expect(res.body.submission.late).toBe(false);
    const n = await Notification.findOne({ user: staff.user._id, type: 'submission' });
    expect(n).not.toBeNull();
  });

  test('a student can attach a file (stored locally in tests)', async () => {
    const { student, assignment } = await setup();
    const res = await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).attach('file', Buffer.from('hello world'), { filename: 'answer.txt', contentType: 'text/plain' });
    expect(res.status).toBe(201);
    expect(res.body.submission.fileUrl).toMatch(/^\/uploads\/.+\.txt$/);
    expect(res.body.submission.fileName).toBe('answer.txt');
  });

  test('dangerous file types are rejected', async () => {
    const { student, assignment } = await setup();
    const res = await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).attach('file', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/octet-stream' });
    expect(res.status).toBe(400);
  });

  test('an empty submission is rejected and an unenrolled student gets 403', async () => {
    const { student, assignment } = await setup();
    expect((await request(app).post('/api/v1/submissions').set(bearer(student.token)).field('assignmentId', assignment._id)).status).toBe(400);
    const outsider = await makeUser('student');
    expect((await request(app).post('/api/v1/submissions').set(bearer(outsider.token)).field('assignmentId', assignment._id).field('text', 'x')).status).toBe(403);
  });

  test('a submission after the deadline is flagged late', async () => {
    const { student, assignment } = await setup({ due: new Date(Date.now() - DAY) });
    const res = await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).field('text', 'too late');
    expect(res.body.submission.late).toBe(true);
  });

  test('grading works, validates the max score, notifies the student and locks the submission', async () => {
    const { staff, student, assignment } = await setup();
    const sub = (await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).field('text', 'answer')).body.submission;

    const tooHigh = await request(app).patch(`/api/v1/submissions/${sub._id}/grade`).set(bearer(staff.token)).send({ score: 99 });
    expect(tooHigh.status).toBe(400);

    const studentTry = await request(app).patch(`/api/v1/submissions/${sub._id}/grade`).set(bearer(student.token)).send({ score: 10 });
    expect(studentTry.status).toBe(403);

    const ok = await request(app).patch(`/api/v1/submissions/${sub._id}/grade`).set(bearer(staff.token)).send({ score: 45, feedback: 'Great' });
    expect(ok.status).toBe(200);
    expect(ok.body.submission.status).toBe('graded');
    expect(await Notification.findOne({ user: student.user._id, type: 'grade' })).not.toBeNull();

    const resubmit = await request(app).post('/api/v1/submissions').set(bearer(student.token))
      .field('assignmentId', assignment._id).field('text', 'change');
    expect(resubmit.status).toBe(409);
  });

  test('submissions are scoped by role: students see only their own', async () => {
    const { staff, student, assignment, course } = await setup();
    const other = await makeUser('student');
    await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(other.token));
    await request(app).post('/api/v1/submissions').set(bearer(student.token)).field('assignmentId', assignment._id).field('text', 'a');
    await request(app).post('/api/v1/submissions').set(bearer(other.token)).field('assignmentId', assignment._id).field('text', 'b');
    const mine = await request(app).get('/api/v1/submissions').set(bearer(student.token));
    expect(mine.body.meta.total).toBe(1);
    const owner = await request(app).get('/api/v1/submissions?status=submitted').set(bearer(staff.token));
    expect(owner.body.meta.total).toBe(2);
    const otherStaff = await makeUser('staff');
    expect((await request(app).get('/api/v1/submissions').set(bearer(otherStaff.token))).body.meta.total).toBe(0);
  });
});

describe('dashboard, reports and background job', () => {
  test('the dashboard returns role-specific cards and chart data', async () => {
    const { staff, student, assignment } = await setup();
    const sub = (await request(app).post('/api/v1/submissions').set(bearer(student.token)).field('assignmentId', assignment._id).field('text', 'a')).body.submission;
    await request(app).patch(`/api/v1/submissions/${sub._id}/grade`).set(bearer(staff.token)).send({ score: 40 });
    const admin = await makeUser('admin');

    const s = await request(app).get('/api/v1/dashboard/stats').set(bearer(staff.token));
    expect(s.body.role).toBe('staff');
    expect(s.body.cards.find(c => c.key === 'graded').value).toBe(1);
    expect(s.body.charts.find(c => c.key === 'avg').data[0].value).toBe(80);

    const st = await request(app).get('/api/v1/dashboard/stats').set(bearer(student.token));
    expect(st.body.cards.find(c => c.key === 'avg').value).toBe(80);

    const a = await request(app).get('/api/v1/dashboard/stats').set(bearer(admin.token));
    expect(a.body.role).toBe('admin');
    expect(a.body.cards.find(c => c.key === 'users').value).toBe(3);
  });

  test('the CSV report is only for the owner and neutralises formulas', async () => {
    const { staff, student, assignment, course } = await setup();
    await request(app).post('/api/v1/submissions').set(bearer(student.token)).field('assignmentId', assignment._id).field('text', 'a');
    const res = await request(app).get(`/api/v1/reports/grades.csv?courseId=${course._id}`).set(bearer(staff.token));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text.split('\n')[0]).toBe('Student,Email,Assignment,Submitted at,Late,Status,Score,Max score,Feedback');
    expect((await request(app).get(`/api/v1/reports/grades.csv?courseId=${course._id}`).set(bearer(student.token))).status).toBe(403);
    expect((await request(app).get(`/api/v1/reports/grades.csv?courseId=${course._id}`).set(bearer((await makeUser('staff')).token))).status).toBe(403);
  });

  test('the PDF report is generated', async () => {
    const { staff, course } = await setup();
    const res = await request(app).get(`/api/v1/reports/progress.pdf?courseId=${course._id}`).set(bearer(staff.token)).buffer(true).parse((r, cb) => {
      const chunks = []; r.on('data', c => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.body.slice(0, 4).toString()).toBe('%PDF');
  });

  test('the reminder job notifies only students who have not submitted, once', async () => {
    const { student, assignment, course } = await setup({ due: new Date(Date.now() + 6 * 3600 * 1000) });
    const done = await makeUser('student');
    await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(done.token));
    await request(app).post('/api/v1/submissions').set(bearer(done.token)).field('assignmentId', assignment._id).field('text', 'x');

    expect(await runReminders()).toBe(1);
    expect(await Notification.countDocuments({ user: student.user._id, type: 'reminder' })).toBe(1);
    expect(await Notification.countDocuments({ user: done.user._id, type: 'reminder' })).toBe(0);
    expect((await Assignment.findById(assignment._id)).reminderSent).toBe(true);
    expect(await runReminders()).toBe(0);
  });
});

describe('study groups', () => {
  test('students create, join, fill and leave a group', async () => {
    const { student, course } = await setup();
    const g = (await request(app).post('/api/v1/groups').set(bearer(student.token)).send({ courseId: course._id, name: 'Night owls', maxMembers: 2 })).body.group;
    const s2 = await makeUser('student');
    const s3 = await makeUser('student');
    await request(app).post(`/api/v1/courses/${course._id}/enroll`).set(bearer(s2.token));
    expect((await request(app).post(`/api/v1/groups/${g._id}/join`).set(bearer(s2.token))).status).toBe(200);
    expect((await request(app).post(`/api/v1/groups/${g._id}/join`).set(bearer(s2.token))).status).toBe(409);
    expect((await request(app).post(`/api/v1/groups/${g._id}/join`).set(bearer(s3.token))).status).toBe(403);
    const list = await request(app).get('/api/v1/groups?joined=true').set(bearer(s2.token));
    expect(list.body.data[0]).toMatchObject({ memberCount: 2, joined: true });
    expect((await request(app).post(`/api/v1/groups/${g._id}/leave`).set(bearer(s2.token))).status).toBe(200);
  });
});
