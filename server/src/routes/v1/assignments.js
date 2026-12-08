const router = require('express').Router();
const { z } = require('zod');
const Assignment = require('../../models/Assignment');
const Enrollment = require('../../models/Enrollment');
const Submission = require('../../models/Submission');
const { authenticate, authorize } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip } = require('../../utils/pagination');
const { canManage, loadCourse, assertCourseAccess } = require('../../services/access');
const { notifyMany } = require('../../services/notify');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');
const idParam = z.object({ id: objectId });

router.use(authenticate);

router.get('/', validate({ query: z.object({ ...paginationShape, courseId: objectId }) }), ah(async (req, res) => {
  const { page, limit, courseId } = req.query;
  const course = await loadCourse(courseId);
  await assertCourseAccess(req.user, course);
  const filter = { course: course._id };
  const [total, items] = await Promise.all([
    Assignment.countDocuments(filter),
    Assignment.find(filter).sort({ dueDate: 1 }).skip(skip(page, limit)).limit(limit).lean()
  ]);
  let mySubs = {};
  if (req.user.role === 'student') {
    const subs = await Submission.find({ student: req.user._id, assignment: { $in: items.map(a => a._id) } })
      .select('assignment status score late feedback fileUrl fileName').lean();
    mySubs = Object.fromEntries(subs.map(s => [String(s.assignment), s]));
  }
  res.json({
    data: items.map(a => ({ ...a, mySubmission: req.user.role === 'student' ? (mySubs[String(a._id)] || null) : undefined })),
    meta: meta(total, page, limit)
  });
}));

const body = z.object({
  title: z.string().trim().min(3, 'Title is too short.').max(120),
  description: z.string().trim().max(4000).optional(),
  dueDate: z.coerce.date(),
  maxScore: z.coerce.number().int().min(1).max(1000).default(100)
});

router.post('/', authorize('staff', 'admin'), validate({ body: body.extend({ courseId: objectId }) }), ah(async (req, res) => {
  const { courseId, ...fields } = req.body;
  const course = await loadCourse(courseId);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can add assignments.');
  const assignment = await Assignment.create({ ...fields, course: course._id, createdBy: req.user._id });
  const students = await Enrollment.find({ course: course._id, status: 'active' }).distinct('user');
  await notifyMany(students, { type: 'assignment', message: `New assignment in ${course.code}: ${assignment.title}`, link: `/courses/${course._id}` });
  res.status(201).json({ assignment });
}));

async function loadManaged(req) {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError(404, 'Assignment not found.');
  const course = await loadCourse(assignment.course);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can change this assignment.');
  return assignment;
}

router.patch('/:id', authorize('staff', 'admin'), validate({ params: idParam, body: body.partial() }), ah(async (req, res) => {
  const assignment = await loadManaged(req);
  Object.assign(assignment, req.body);
  await assignment.save();
  res.json({ assignment });
}));

router.delete('/:id', authorize('staff', 'admin'), validate({ params: idParam }), ah(async (req, res) => {
  const assignment = await loadManaged(req);
  await Submission.deleteMany({ assignment: assignment._id });
  await assignment.deleteOne();
  res.json({ message: 'Assignment deleted.' });
}));

module.exports = router;
