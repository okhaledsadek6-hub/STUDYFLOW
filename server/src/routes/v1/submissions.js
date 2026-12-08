const router = require('express').Router();
const { z } = require('zod');
const Assignment = require('../../models/Assignment');
const Course = require('../../models/Course');
const Enrollment = require('../../models/Enrollment');
const Submission = require('../../models/Submission');
const { SUBMISSION_STATUS } = require('../../constants');
const { authenticate, authorize } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const sanitizeBody = require('../../middleware/sanitize');
const upload = require('../../middleware/upload');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip } = require('../../utils/pagination');
const { canManage } = require('../../services/access');
const { notify } = require('../../services/notify');
const storage = require('../../services/storage');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');
const idParam = z.object({ id: objectId });

router.use(authenticate);

// Students submit text and/or one file (multipart/form-data). Re-submitting is allowed until graded.
router.post('/', authorize('student'), upload.single('file'), sanitizeBody,
  validate({ body: z.object({ assignmentId: objectId, text: z.string().trim().max(5000).optional() }) }),
  ah(async (req, res) => {
    const { assignmentId, text } = req.body;
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) throw new AppError(404, 'Assignment not found.');
    const enrolled = await Enrollment.exists({ user: req.user._id, course: assignment.course, status: 'active' });
    if (!enrolled) throw new AppError(403, 'You are not enrolled in this course.');
    if (!text && !req.file) throw new AppError(400, 'Provide an answer text or a file.');
    let sub = await Submission.findOne({ assignment: assignment._id, student: req.user._id });
    if (sub && sub.status === 'graded') throw new AppError(409, 'This submission has already been graded.');
    const file = req.file ? await storage.save(req.file) : null;
    if (!sub) sub = new Submission({ assignment: assignment._id, course: assignment.course, student: req.user._id });
    sub.text = text || '';
    if (file) { sub.fileUrl = file.url; sub.fileName = file.name; }
    sub.late = new Date() > assignment.dueDate;
    sub.status = 'submitted';
    sub.submittedAt = new Date();
    await sub.save();
    const course = await Course.findById(assignment.course).select('owner code');
    await notify(course.owner, { type: 'submission', message: `${req.user.name} submitted "${assignment.title}" (${course.code}).`, link: '/submissions' });
    res.status(201).json({ submission: sub });
  }));

const listQuery = z.object({
  ...paginationShape,
  status: z.enum(SUBMISSION_STATUS).optional(),
  courseId: objectId.optional(),
  assignmentId: objectId.optional(),
  late: z.enum(['true', 'false']).optional()
});

router.get('/', validate({ query: listQuery }), ah(async (req, res) => {
  const { page, limit, status, courseId, assignmentId, late } = req.query;
  const u = req.user;
  const filter = {};
  if (u.role === 'student') filter.student = u._id;
  else if (u.role === 'staff') filter.course = { $in: await Course.find({ owner: u._id }).distinct('_id') };
  if (courseId) {
    if (filter.course) filter.course = filter.course.$in.some(i => String(i) === courseId) ? courseId : { $in: [] };
    else filter.course = courseId;
  }
  if (status) filter.status = status;
  if (assignmentId) filter.assignment = assignmentId;
  if (late) filter.late = late === 'true';
  const [total, data] = await Promise.all([
    Submission.countDocuments(filter),
    Submission.find(filter).sort({ submittedAt: -1 }).skip(skip(page, limit)).limit(limit)
      .populate('student', 'name email').populate('assignment', 'title maxScore dueDate').populate('course', 'title code').lean()
  ]);
  res.json({ data, meta: meta(total, page, limit) });
}));

router.patch('/:id/grade', authorize('staff', 'admin'), validate({
  params: idParam,
  body: z.object({ score: z.coerce.number().min(0, 'Score cannot be negative.'), feedback: z.string().trim().max(1000).optional() })
}), ah(async (req, res) => {
  const sub = await Submission.findById(req.params.id);
  if (!sub) throw new AppError(404, 'Submission not found.');
  const [assignment, course] = await Promise.all([Assignment.findById(sub.assignment), Course.findById(sub.course)]);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can grade this submission.');
  if (req.body.score > assignment.maxScore) throw new AppError(400, `Score cannot exceed ${assignment.maxScore}.`);
  sub.score = req.body.score;
  sub.feedback = req.body.feedback || '';
  sub.status = 'graded';
  sub.gradedBy = req.user._id;
  sub.gradedAt = new Date();
  await sub.save();
  await notify(sub.student, { type: 'grade', message: `"${assignment.title}" (${course.code}) was graded: ${sub.score}/${assignment.maxScore}.`, link: `/courses/${course._id}` });
  res.json({ submission: sub });
}));

module.exports = router;
