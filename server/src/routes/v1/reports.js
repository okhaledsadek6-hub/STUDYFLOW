const router = require('express').Router();
const { z } = require('zod');
const Enrollment = require('../../models/Enrollment');
const Submission = require('../../models/Submission');
const Assignment = require('../../models/Assignment');
const { authenticate, authorize } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { toCsv } = require('../../utils/csv');
const { canManage, loadCourse } = require('../../services/access');

router.use(authenticate, authorize('staff', 'admin'));
const query = z.object({ courseId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.') });

async function managedCourse(req) {
  const course = await loadCourse(req.query.courseId);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can export reports.');
  return course;
}

router.get('/grades.csv', validate({ query }), ah(async (req, res) => {
  const course = await managedCourse(req);
  const subs = await Submission.find({ course: course._id }).sort({ submittedAt: 1 })
    .populate('student', 'name email').populate('assignment', 'title maxScore').lean();
  const rows = subs.map(s => ({
    student: s.student && s.student.name, email: s.student && s.student.email, assignment: s.assignment && s.assignment.title,
    submittedAt: s.submittedAt.toISOString(), late: s.late ? 'yes' : 'no', status: s.status,
    score: s.score, max: s.assignment && s.assignment.maxScore, feedback: s.feedback
  }));
  const csv = toCsv([
    { key: 'student', label: 'Student' }, { key: 'email', label: 'Email' }, { key: 'assignment', label: 'Assignment' },
    { key: 'submittedAt', label: 'Submitted at' }, { key: 'late', label: 'Late' }, { key: 'status', label: 'Status' },
    { key: 'score', label: 'Score' }, { key: 'max', label: 'Max score' }, { key: 'feedback', label: 'Feedback' }
  ], rows);
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${course.code}-grades.csv"` });
  res.send(csv);
}));

router.get('/progress.pdf', validate({ query }), ah(async (req, res) => {
  const course = await managedCourse(req);
  const PDFDocument = require('pdfkit');
  const [enrollments, assignments, subs] = await Promise.all([
    Enrollment.find({ course: course._id, status: 'active' }).populate('user', 'name email').lean(),
    Assignment.find({ course: course._id }).lean(),
    Submission.find({ course: course._id }).lean()
  ]);
  const maxByAssignment = Object.fromEntries(assignments.map(a => [String(a._id), a.maxScore]));
  const doc = new PDFDocument({ margin: 50 });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${course.code}-progress.pdf"` });
  doc.pipe(res);
  doc.fontSize(20).text(`${course.code} - Progress report`);
  doc.fontSize(11).fillColor('#555').text(`${course.title}  |  Generated ${new Date().toISOString().slice(0, 10)}`).moveDown();
  doc.fillColor('#000');
  enrollments.forEach(e => {
    const mine = subs.filter(s => String(s.student) === String(e.user._id));
    const graded = mine.filter(s => s.status === 'graded');
    const pcts = graded.map(s => (s.score / maxByAssignment[String(s.assignment)]) * 100);
    const avg = pcts.length ? (pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1) + '%' : 'n/a';
    doc.fontSize(12).text(`${e.user.name} (${e.user.email})`);
    doc.fontSize(10).fillColor('#444').text(`Submitted ${mine.length}/${assignments.length}  |  Graded ${graded.length}  |  Average ${avg}`).fillColor('#000').moveDown(0.6);
  });
  if (!enrollments.length) doc.fontSize(11).text('No enrolled students yet.');
  doc.end();
}));

module.exports = router;
