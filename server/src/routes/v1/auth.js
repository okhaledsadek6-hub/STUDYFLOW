const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { z } = require('zod');
const env = require('../../config/env');
const User = require('../../models/User');
const RefreshToken = require('../../models/RefreshToken');
const { signAccess, newRefreshToken, hashToken } = require('../../utils/tokens');
const { AppError } = require('../../middleware/error');
const { authenticate } = require('../../middleware/auth');
const { makeLimiter } = require('../../middleware/rateLimit');
const validate = require('../../middleware/validate');
const ah = require('../../utils/asyncHandler');

const COOKIE = 'sf_refresh';
const cookieOpts = { httpOnly: true, secure: env.cookieSecure, sameSite: env.cookieSameSite, path: '/api/v1/auth' };
const credentialLimiter = makeLimiter({ windowMs: 15 * 60 * 1000, max: env.authRateMax, message: 'Too many attempts. Try again in 15 minutes.' });

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(120);
const password = z.string().min(8, 'Password must be at least 8 characters.').max(72)
  .regex(/[A-Za-z]/, 'Password must contain a letter.').regex(/\d/, 'Password must contain a number.');
const registerSchema = z.object({ name: z.string().trim().min(2, 'Name is too short.').max(60), email, password });
const loginSchema = z.object({ email, password: z.string().min(1).max(72) });

const publicUser = u => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, active: u.active });

// Issues an access token and sets a rotating refresh token in an HTTP-only cookie.
async function startSession(res, user, family) {
  const { raw, hash } = newRefreshToken();
  const doc = await RefreshToken.create({
    user: user._id, tokenHash: hash, family: family || crypto.randomUUID(),
    expiresAt: new Date(Date.now() + env.refreshTtlMs)
  });
  res.cookie(COOKIE, raw, { ...cookieOpts, maxAge: env.refreshTtlMs });
  return { accessToken: signAccess(user), doc };
}

router.post('/register', credentialLimiter, validate({ body: registerSchema }), ah(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new AppError(409, 'This email is already registered.');
  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  // Public registration can only ever create students. Staff/admin roles are granted by an admin.
  const user = await User.create({ name, email, passwordHash, role: 'student' });
  const { accessToken } = await startSession(res, user);
  res.status(201).json({ user: publicUser(user), accessToken });
}));

router.post('/login', credentialLimiter, validate({ body: loginSchema }), ah(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash name email role active');
  const ok = user && await bcrypt.compare(req.body.password, user.passwordHash);
  if (!ok) throw new AppError(401, 'Incorrect email or password.');
  if (!user.active) throw new AppError(403, 'This account has been deactivated.');
  const { accessToken } = await startSession(res, user);
  res.json({ user: publicUser(user), accessToken });
}));

router.post('/refresh', ah(async (req, res) => {
  const raw = req.cookies && req.cookies[COOKIE];
  if (!raw) throw new AppError(401, 'No refresh token.');
  const doc = await RefreshToken.findOne({ tokenHash: hashToken(raw) });
  if (!doc) throw new AppError(401, 'Invalid refresh token.');
  if (doc.revokedAt) {
    // A rotated token was used again: assume theft and end the whole session family.
    await RefreshToken.updateMany({ family: doc.family, revokedAt: null }, { revokedAt: new Date() });
    res.clearCookie(COOKIE, cookieOpts);
    throw new AppError(401, 'Refresh token reuse detected. Please log in again.');
  }
  if (doc.expiresAt < new Date()) throw new AppError(401, 'Refresh token expired.');
  const user = await User.findById(doc.user).select('name email role active');
  if (!user || !user.active) throw new AppError(401, 'Account not available.');
  doc.revokedAt = new Date();
  const { accessToken, doc: next } = await startSession(res, user, doc.family);
  doc.replacedBy = next._id;
  await doc.save();
  res.json({ user: publicUser(user), accessToken });
}));

router.post('/logout', ah(async (req, res) => {
  const raw = req.cookies && req.cookies[COOKIE];
  if (raw) await RefreshToken.updateOne({ tokenHash: hashToken(raw), revokedAt: null }, { revokedAt: new Date() });
  res.clearCookie(COOKIE, cookieOpts);
  res.json({ message: 'Logged out.' });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
