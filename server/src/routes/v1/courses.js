const router = require('express').Router();
const { z } = require('zod');
const Course = require('../../models/Course');
const Enrollment = require('../../models/Enrollment');
const Assignment = require('../../models/Assignment');
const Submission = require('../../models/Submission');
const StudyGroup = require('../../models/StudyGroup');
const { COURSE_STATUS } = require('../../constants');
const { authenticate, authorize } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip, escapeRegex } = require('../../utils/pagination');
const { canManage, loadCourse } = require('../../services/access');
const { notify } = require('../../services/notify');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');
const idParam = z.object({ id: objectId });

router.use(authenticate);

const listQuery = z.object({
  ...paginationShape,
  q: z.string().trim().max(60).optional(),
  status: z.enum(COURSE_STATUS).optional(),
  mine: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'title', 'code']).default('newest')
});
const SORTS = { newest: { createdAt: -1 }, title: { title: 1 }, code: { code: 1 } };

router.get('/', validate({ query: listQuery }), ah(async (req, res) => {
  const { page, limit, q, status, mine, sort } = req.query;
  const u = req.user;
  const filter = {};
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ title: rx }, { code: rx }, { description: rx }]; }
  if (u.role === 'student') {
    if (mine === 'true') {
      filter._id = { $in: await Enrollment.find({ user: u._id, status: 'active' }).distinct('course') };
      if (status) filter.status = status;
    } else filter.status = 'active';
  } else {
    if (status) filter.status = status;
    if (mine === 'true') filter.owner = u._id;
  }
  const [total, items] = await Promise.all([
    Course.countDocuments(filter),
    Course.find(filter).sort(SORTS[sort]).skip(skip(page, limit)).limit(limit).populate('owner', 'name email').lean()
  ]);
  const ids = items.map(c => c._id);
  const counts = await Enrollment.aggregate([
    { $match: { course: { $in: ids }, status: 'active' } },
    { $group: { _id: '$course', n: { $sum: 1 } } }
  ]);
  const countMap = Object.fromEntries(counts.map(c => [String(c._id), c.n]));
  const mineSet = u.role === 'student'
    ? new Set((await Enrollment.find({ user: u._id, course: { $in: ids }, status: 'active' }).distinct('course')).map(String))
    : null;
  res.json({
    data: items.map(c => ({ ...c, enrolledCount: countMap[String(c._id)] || 0, enrolled: mineSet ? mineSet.has(String(c._id)) : undefined })),
    meta: meta(total, page, limit)
  });
}));

const courseBody = z.object({
  title: z.string().trim().min(3, 'Title is too short.').max(120),
  code: z.string().trim().min(2).max(20),
  description: z.string().trim().max(2000).optional(),
  capacity: z.coerce.number().int().min(1).max(1000).optional(),
  status: z.enum(COURSE_STATUS).optional()
});

router.post('/', authorize('staff', 'admin'), validate({ body: courseBody }), ah(async (req, res) => {
  const course = await Course.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ course });
}));

router.get('/:id', validate({ params: idParam }), ah(async (req, res) => {
  const course = await Course.findById(req.params.id).populate('owner', 'name email').lean();
  if (!course) throw new AppError(404, 'Course not found.');
  if (req.user.role === 'student' && course.status !== 'active') {
    const enrolled = await Enrollment.exists({ user: req.user._id, course: course._id, status: 'active' });
    if (!enrolled) throw new AppError(404, 'Course not found.');
  }
  const enrolledCount = await Enrollment.countDocuments({ course: course._id, status: 'active' });
  const enrolled = req.user.role === 'student'
    ? !!(await Enrollment.exists({ user: req.user._id, course: course._id, status: 'active' })) : undefined;
  res.json({ course: { ...course, enrolledCount, enrolled, canManage: canManage(req.user, { owner: course.owner._id }) } });
}));

router.patch('/:id', authorize('staff', 'admin'), validate({ params: idParam, body: courseBody.partial() }), ah(async (req, res) => {
  const course = await loadCourse(req.params.id);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can edit this course.');
  Object.assign(course, req.body);
  await course.save();
  res.json({ course });
}));

router.delete('/:id', authorize('staff', 'admin'), validate({ params: idParam }), ah(async (req, res) => {
  const course = await loadCourse(req.params.id);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can delete this course.');
  await Promise.all([
    Submission.deleteMany({ course: course._id }), Assignment.deleteMany({ course: course._id }),
    Enrollment.deleteMany({ course: course._id }), StudyGroup.deleteMany({ course: course._id })
  ]);
  await course.deleteOne();
  res.json({ message: 'Course deleted.' });
}));

router.post('/:id/enroll', authorize('student'), validate({ params: idParam }), ah(async (req, res) => {
  const course = await loadCourse(req.params.id);
  if (course.status !== 'active') throw new AppError(400, 'This course is not open for enrollment.');
  const existing = await Enrollment.findOne({ user: req.user._id, course: course._id });
  if (existing && existing.status === 'active') throw new AppError(409, 'You are already enrolled in this course.');
  const count = await Enrollment.countDocuments({ course: course._id, status: 'active' });
  if (count >= course.capacity) throw new AppError(409, 'This course is full.');
  if (existing) { existing.status = 'active'; await existing.save(); }
  else await Enrollment.create({ user: req.user._id, course: course._id });
  await notify(course.owner, { type: 'enrollment', message: `${req.user.name} enrolled in ${course.code}.`, link: `/courses/${course._id}` });
  res.status(201).json({ message: 'Enrolled successfully.' });
}));

router.delete('/:id/enroll', authorize('student'), validate({ params: idParam }), ah(async (req, res) => {
  const result = await Enrollment.updateOne({ user: req.user._id, course: req.params.id, status: 'active' }, { status: 'dropped' });
  if (!result.matchedCount) throw new AppError(404, 'You are not enrolled in this course.');
  res.json({ message: 'You left the course.' });
}));

router.get('/:id/students', authorize('staff', 'admin'), validate({ params: idParam, query: z.object(paginationShape) }), ah(async (req, res) => {
  const course = await loadCourse(req.params.id);
  if (!canManage(req.user, course)) throw new AppError(403, 'Only the course owner can view its students.');
  const { page, limit } = req.query;
  const filter = { course: course._id, status: 'active' };
  const [total, rows] = await Promise.all([
    Enrollment.countDocuments(filter),
    Enrollment.find(filter).sort({ createdAt: 1 }).skip(skip(page, limit)).limit(limit).populate('user', 'name email').lean()
  ]);
  res.json({ data: rows.map(r => ({ _id: r.user._id, name: r.user.name, email: r.user.email, enrolledAt: r.createdAt })), meta: meta(total, page, limit) });
}));

module.exports = router;
