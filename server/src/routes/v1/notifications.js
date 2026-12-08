const router = require('express').Router();
const { z } = require('zod');
const Notification = require('../../models/Notification');
const { authenticate } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip } = require('../../utils/pagination');

router.use(authenticate);

router.get('/', validate({ query: z.object({ ...paginationShape, unread: z.enum(['true']).optional() }) }), ah(async (req, res) => {
  const { page, limit, unread } = req.query;
  const filter = { user: req.user._id };
  if (unread) filter.read = false;
  const [total, data, unreadCount] = await Promise.all([
    Notification.countDocuments(filter),
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip(page, limit)).limit(limit).lean(),
    Notification.countDocuments({ user: req.user._id, read: false })
  ]);
  res.json({ data, meta: { ...meta(total, page, limit), unreadCount } });
}));

router.patch('/read-all', ah(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read.' });
}));

router.patch('/:id/read', validate({ params: z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.') }) }), ah(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true });
  if (!n) throw new AppError(404, 'Notification not found.');
  res.json({ notification: n });
}));

module.exports = router;
