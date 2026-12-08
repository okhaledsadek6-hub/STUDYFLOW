const router = require('express').Router();
const User = require('../../models/User');
const Course = require('../../models/Course');
const Enrollment = require('../../models/Enrollment');
const Assignment = require('../../models/Assignment');
const Submission = require('../../models/Submission');
const { authenticate } = require('../../middleware/auth');
const ah = require('../../utils/asyncHandler');

router.use(authenticate);

// Graded submissions joined to their assignment, with the score as a percentage of the maximum.
const pctStages = match => [
  { $match: { status: 'graded', ...match } },
  { $lookup: { from: Assignment.collection.name, localField: 'assignment', foreignField: '_id', as: 'a' } },
  { $unwind: '$a' },
  { $project: { course: 1, student: 1, pct: { $multiply: [{ $divide: ['$score', '$a.maxScore'] }, 100] } } }
];

const round = n => Math.round((n || 0) * 10) / 10;
const toPairs = rows => rows.map(r => ({ name: String(r._id), value: r.n }));

async function avgByCourse(match) {
  const rows = await Submission.aggregate([...pctStages(match), { $group: { _id: '$course', avg: { $avg: '$pct' }, n: { $sum: 1 } } }, { $sort: { avg: -1 } }, { $limit: 8 }]);
  const courses = await Course.find({ _id: { $in: rows.map(r => r._id) } }).select('code').lean();
  const codes = Object.fromEntries(courses.map(c => [String(c._id), c.code]));
  return rows.map(r => ({ name: codes[String(r._id)] || 'Course', value: round(r.avg) }));
}

async function gradeBuckets(match) {
  const rows = await Submission.aggregate([...pctStages(match), { $bucket: { groupBy: '$pct', boundaries: [0, 60, 70, 80, 90, 1000], default: 'other', output: { n: { $sum: 1 } } } }]);
  const labels = { 0: 'Below 60', 60: '60-69', 70: '70-79', 80: '80-89', 90: '90-100' };
  const map = Object.fromEntries(rows.map(r => [String(r._id), r.n]));
  return Object.keys(labels).map(k => ({ name: labels[k], value: map[k] || 0 }));
}

async function perDay(match, days = 14) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await Submission.aggregate([
    { $match: { ...match, submittedAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$submittedAt' } }, n: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  return toPairs(rows);
}

router.get('/stats', ah(async (req, res) => {
  const u = req.user;

  if (u.role === 'admin') {
    const [users, courses, enrollments, submissions, byRole, byStatus, subStatus, daily, avg] = await Promise.all([
      User.countDocuments(), Course.countDocuments(), Enrollment.countDocuments({ status: 'active' }), Submission.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      Course.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Submission.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      perDay({}), avgByCourse({})
    ]);
    return res.json({
      role: 'admin',
      cards: [{ key: 'users', label: 'Users', value: users }, { key: 'courses', label: 'Courses', value: courses },
        { key: 'enrollments', label: 'Active enrollments', value: enrollments }, { key: 'submissions', label: 'Submissions', value: submissions }],
      charts: [
        { key: 'roles', title: 'Users by role', type: 'pie', data: toPairs(byRole) },
        { key: 'courseStatus', title: 'Courses by status', type: 'bar', data: toPairs(byStatus) },
        { key: 'submissionStatus', title: 'Submissions by status', type: 'pie', data: toPairs(subStatus) },
        { key: 'daily', title: 'Submissions per day (last 14 days)', type: 'line', data: daily },
        { key: 'avg', title: 'Average grade by course (%)', type: 'bar', data: avg }
      ],
      upcoming: []
    });
  }

  if (u.role === 'staff') {
    const courseIds = await Course.find({ owner: u._id }).distinct('_id');
    const match = { course: { $in: courseIds } };
    const [students, pending, graded, late, daily, avg, buckets] = await Promise.all([
      Enrollment.distinct('user', { course: { $in: courseIds }, status: 'active' }),
      Submission.countDocuments({ ...match, status: 'submitted' }), Submission.countDocuments({ ...match, status: 'graded' }),
      Submission.countDocuments({ ...match, late: true }), perDay(match), avgByCourse(match), gradeBuckets(match)
    ]);
    return res.json({
      role: 'staff',
      cards: [{ key: 'courses', label: 'My courses', value: courseIds.length }, { key: 'students', label: 'Students', value: students.length },
        { key: 'pending', label: 'Awaiting grading', value: pending }, { key: 'graded', label: 'Graded', value: graded }, { key: 'late', label: 'Late submissions', value: late }],
      charts: [
        { key: 'daily', title: 'Submissions per day (last 14 days)', type: 'line', data: daily },
        { key: 'avg', title: 'Average grade by course (%)', type: 'bar', data: avg },
        { key: 'buckets', title: 'Grade distribution', type: 'bar', data: buckets }
      ],
      upcoming: []
    });
  }

  const courseIds = await Enrollment.find({ user: u._id, status: 'active' }).distinct('course');
  const mine = { student: u._id };
  const submittedIds = await Submission.find(mine).distinct('assignment');
  const [submitted, graded, avgRows, avg, upcoming, daily] = await Promise.all([
    Submission.countDocuments(mine), Submission.countDocuments({ ...mine, status: 'graded' }),
    Submission.aggregate([...pctStages(mine), { $group: { _id: null, avg: { $avg: '$pct' } } }]),
    avgByCourse(mine),
    Assignment.find({ course: { $in: courseIds }, dueDate: { $gte: new Date() }, _id: { $nin: submittedIds } }).sort({ dueDate: 1 }).limit(5).populate('course', 'code title').lean(),
    perDay(mine, 30)
  ]);
  res.json({
    role: 'student',
    cards: [{ key: 'courses', label: 'My courses', value: courseIds.length }, { key: 'submitted', label: 'Submitted', value: submitted },
      { key: 'graded', label: 'Graded', value: graded }, { key: 'avg', label: 'Average grade (%)', value: round(avgRows[0] && avgRows[0].avg) },
      { key: 'todo', label: 'Upcoming to-do', value: upcoming.length }],
    charts: [
      { key: 'avg', title: 'My average by course (%)', type: 'bar', data: avg },
      { key: 'daily', title: 'My submissions (last 30 days)', type: 'line', data: daily }
    ],
    upcoming: upcoming.map(a => ({ _id: a._id, title: a.title, dueDate: a.dueDate, course: a.course }))
  });
}));

module.exports = router;
