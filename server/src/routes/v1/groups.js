const router = require('express').Router();
const { z } = require('zod');
const Course = require('../../models/Course');
const Enrollment = require('../../models/Enrollment');
const StudyGroup = require('../../models/StudyGroup');
const { authenticate } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip, escapeRegex } = require('../../utils/pagination');
const { assertCourseAccess, loadCourse } = require('../../services/access');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');
const idParam = z.object({ id: objectId });

router.use(authenticate);

router.get('/', validate({ query: z.object({ ...paginationShape, courseId: objectId.optional(), q: z.string().trim().max(60).optional(), joined: z.enum(['true']).optional() }) }), ah(async (req, res) => {
  const { page, limit, courseId, q, joined } = req.query;
  const u = req.user;
  const filter = {};
  if (u.role === 'student') filter.course = { $in: await Enrollment.find({ user: u._id, status: 'active' }).distinct('course') };
  else if (u.role === 'staff') filter.course = { $in: await Course.find({ owner: u._id }).distinct('_id') };
  if (courseId) {
    if (filter.course) filter.course = filter.course.$in.some(i => String(i) === courseId) ? courseId : { $in: [] };
    else filter.course = courseId;
  }
  if (q) filter.name = new RegExp(escapeRegex(q), 'i');
  if (joined) filter.members = u._id;
  const [total, items] = await Promise.all([
    StudyGroup.countDocuments(filter),
    StudyGroup.find(filter).sort({ createdAt: -1 }).skip(skip(page, limit)).limit(limit)
      .populate('course', 'title code').populate('owner', 'name').populate('members', 'name').lean()
  ]);
  res.json({
    data: items.map(g => ({ ...g, memberCount: g.members.length, joined: g.members.some(m => String(m._id) === String(u._id)) })),
    meta: meta(total, page, limit)
  });
}));

router.post('/', validate({ body: z.object({ courseId: objectId, name: z.string().trim().min(3, 'Name is too short.').max(80), maxMembers: z.coerce.number().int().min(2).max(50).default(6) }) }), ah(async (req, res) => {
  if (req.user.role === 'admin') throw new AppError(403, 'Admins do not create study groups.');
  const course = await loadCourse(req.body.courseId);
  await assertCourseAccess(req.user, course);
  const group = await StudyGroup.create({ name: req.body.name, course: course._id, owner: req.user._id, maxMembers: req.body.maxMembers, members: [req.user._id] });
  res.status(201).json({ group });
}));

router.post('/:id/join', validate({ params: idParam }), ah(async (req, res) => {
  if (req.user.role !== 'student') throw new AppError(403, 'Only students can join study groups.');
  const group = await StudyGroup.findById(req.params.id);
  if (!group) throw new AppError(404, 'Group not found.');
  await assertCourseAccess(req.user, await loadCourse(group.course));
  if (group.members.some(m => String(m) === String(req.user._id))) throw new AppError(409, 'You are already in this group.');
  if (group.members.length >= group.maxMembers) throw new AppError(409, 'This group is full.');
  group.members.push(req.user._id);
  await group.save();
  res.json({ message: 'Joined group.' });
}));

router.post('/:id/leave', validate({ params: idParam }), ah(async (req, res) => {
  const result = await StudyGroup.updateOne({ _id: req.params.id, members: req.user._id }, { $pull: { members: req.user._id } });
  if (!result.matchedCount) throw new AppError(404, 'You are not in this group.');
  res.json({ message: 'Left group.' });
}));

router.delete('/:id', validate({ params: idParam }), ah(async (req, res) => {
  const group = await StudyGroup.findById(req.params.id);
  if (!group) throw new AppError(404, 'Group not found.');
  if (req.user.role !== 'admin' && String(group.owner) !== String(req.user._id)) throw new AppError(403, 'Only the group owner can delete it.');
  await group.deleteOne();
  res.json({ message: 'Group deleted.' });
}));

module.exports = router;
