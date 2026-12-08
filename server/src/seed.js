// Fills the database with realistic demo data. Usage: npm run seed   (add --force to run in production)
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('./config/env');
const connectDB = require('./config/db');
const User = require('./models/User');
const Course = require('./models/Course');
const Enrollment = require('./models/Enrollment');
const StudyGroup = require('./models/StudyGroup');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const Notification = require('./models/Notification');
const RefreshToken = require('./models/RefreshToken');

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'Password123';

async function seed() {
  if (env.nodeEnv === 'production' && !process.argv.includes('--force')) throw new Error('Refusing to seed in production without --force.');
  await connectDB();
  await Promise.all([User, Course, Enrollment, StudyGroup, Assignment, Submission, Notification, RefreshToken].map(m => m.deleteMany({})));
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));

  const passwordHash = await bcrypt.hash(PASSWORD, env.bcryptRounds);
  const mk = (name, email, role) => ({ name, email, role, passwordHash });
  const [admin] = await User.insertMany([mk('Admin User', 'admin@studyflow.dev', 'admin')]);
  const staff = await User.insertMany([
    mk('Dr. Sara Hassan', 'staff@studyflow.dev', 'staff'),
    mk('Prof. Omar Khalil', 'omar.khalil@studyflow.dev', 'staff')
  ]);
  const names = ['Student One', 'Mona Adel', 'Youssef Ali', 'Nour Samir', 'Karim Fathy', 'Laila Mostafa', 'Ahmed Tarek', 'Hana Ibrahim', 'Ziad Mahmoud', 'Salma Nabil', 'Mariam Fouad', 'Tamer Gamal'];
  const students = await User.insertMany(names.map((n, i) => mk(n, i === 0 ? 'student@studyflow.dev' : `${n.toLowerCase().replace(/\s+/g, '.')}@studyflow.dev`, 'student')));

  const courses = await Course.insertMany([
    { title: 'Web Engineering & Architecture', code: 'CS301', description: 'Full-stack design, REST APIs, security and deployment.', owner: staff[0]._id, capacity: 40 },
    { title: 'Machine Learning Foundations', code: 'CS320', description: 'Supervised learning, evaluation and model selection.', owner: staff[0]._id, capacity: 35 },
    { title: 'Big Data Systems', code: 'CS340', description: 'Distributed storage and processing pipelines.', owner: staff[1]._id, capacity: 30 },
    { title: 'Software Engineering Studio', code: 'CS360', description: 'Agile teams, testing and code review.', owner: staff[1]._id, capacity: 30 },
    { title: 'Computer Graphics (draft)', code: 'CS380', description: 'Rendering pipelines. Not yet open.', owner: staff[1]._id, status: 'draft', capacity: 25 }
  ]);

  const enrollments = [];
  students.forEach((s, i) => courses.slice(0, 4).forEach((c, j) => { if ((i + j) % 3 !== 0 || i < 3) enrollments.push({ user: s._id, course: c._id }); }));
  await Enrollment.insertMany(enrollments);

  const assignments = [];
  courses.slice(0, 4).forEach((c, j) => {
    [['Project proposal', -20, 100], ['Midterm lab', -7, 50], ['Peer review report', 1, 100], ['Final project', 18, 200]].forEach(([title, offset, max]) =>
      assignments.push({ course: c._id, title: `${title}`, description: `${title} for ${c.code}.`, dueDate: new Date(Date.now() + (offset + j) * DAY), maxScore: max, createdBy: c.owner }));
  });
  const created = await Assignment.insertMany(assignments);

  const owners = Object.fromEntries(courses.map(c => [String(c._id), c.owner]));
  const enrolledSet = new Set(enrollments.map(e => `${e.user}:${e.course}`));
  const subs = [];
  created.forEach((a, k) => {
    if (a.dueDate > new Date(Date.now() + 2 * DAY)) return;  // future assignments: nothing submitted yet
    students.forEach((s, i) => {
      if (!enrolledSet.has(`${s._id}:${a.course}`) || (i + k) % 5 === 0) return;
      const when = new Date(a.dueDate.getTime() - ((i * 7 + k * 3) % 40 - 8) * 3600 * 1000);
      const graded = a.dueDate < new Date();
      const pct = 55 + ((i * 13 + k * 7) % 45);
      subs.push({
        assignment: a._id, course: a.course, student: s._id, text: `Submission by ${s.name} for ${a.title}.`,
        late: when > a.dueDate, submittedAt: when, status: graded ? 'graded' : 'submitted',
        ...(graded ? { score: Math.round(a.maxScore * pct / 100), feedback: pct > 80 ? 'Excellent work.' : 'Good effort, see comments in class.', gradedBy: owners[String(a.course)], gradedAt: new Date() } : {})
      });
    });
  });
  await Submission.insertMany(subs);

  await StudyGroup.insertMany([
    { name: 'API Night Owls', course: courses[0]._id, owner: students[0]._id, members: [students[0]._id, students[1]._id, students[2]._id], maxMembers: 6 },
    { name: 'ML Exam Prep', course: courses[1]._id, owner: students[3]._id, members: [students[3]._id, students[4]._id], maxMembers: 5 },
    { name: 'Big Data Lab Partners', course: courses[2]._id, owner: students[5]._id, members: [students[5]._id], maxMembers: 4 }
  ]);
  await Notification.insertMany([
    { user: students[0]._id, type: 'assignment', message: 'New assignment in CS301: Peer review report', link: '/courses/' + courses[0]._id },
    { user: staff[0]._id, type: 'submission', message: 'Mona Adel submitted "Peer review report" (CS301).', link: '/submissions' }
  ]);

  console.log(`Seeded: ${students.length + staff.length + 1} users, ${courses.length} courses, ${enrollments.length} enrollments, ${created.length} assignments, ${subs.length} submissions.`);
  console.log(`Demo logins (password for all: ${PASSWORD}):  admin@studyflow.dev | staff@studyflow.dev | student@studyflow.dev`);
  await mongoose.disconnect();
}

seed().catch(err => { console.error(err.message); process.exit(1); });
