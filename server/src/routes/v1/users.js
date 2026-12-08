const router = require('express').Router();
const { z } = require('zod');
const User = require('../../models/User');
const { ROLES } = require('../../constants');
const { authenticate, authorize } = require('../../middleware/auth');
const { AppError } = require('../../middleware/error');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');
const { paginationShape, meta, skip, escapeRegex } = require('../../utils/pagination');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');

router.use(authenticate, authorize('admin'));

const listQuery = z.object({
  ...paginationShape,
  q: z.string().trim().max(60).optional(),
  role: z.enum(ROLES).optional(),
  active: z.enum(['true', 'false']).optional()
});

router.get('/', validate({ query: listQuery }), ah(async (req, res) => {
  const { page, limit, q, role, active } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (active) filter.active = active === 'true';
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ name: rx }, { email: rx }]; }
  const [total, data] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).sort({ createdAt: -1 }).skip(skip(page, limit)).limit(limit).lean()
  ]);
  res.json({ data: data.map(u => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, active: u.active, createdAt: u.createdAt })), meta: meta(total, page, limit) });
}));

router.patch('/:id', validate({
  params: z.object({ id: objectId }),
  body: z.object({ role: z.enum(ROLES).optional(), active: z.boolean().optional() }).refine(b => b.role !== undefined || b.active !== undefined, 'Nothing to update.')
}), ah(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new AppError(400, 'You cannot change your own role or status.');
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError(404, 'User not found.');
  if (req.body.role !== undefined) user.role = req.body.role;
  if (req.body.active !== undefined) user.active = req.body.active;
  await user.save();
  res.json({ user: { id: String(user._id), name: user.name, email: user.email, role: user.role, active: user.active } });
}));

module.exports = router;
