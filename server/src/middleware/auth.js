const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('./error');
const ah = require('../utils/asyncHandler');

// Verifies the access token, then loads the user so role changes and deactivation apply immediately.
const authenticate = ah(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication required.');
  let payload;
  try { payload = jwt.verify(token, env.jwtSecret); }
  catch { throw new AppError(401, 'Invalid or expired token.'); }
  const user = await User.findById(payload.sub).select('name email role active');
  if (!user || !user.active) throw new AppError(401, 'Account not available.');
  req.user = user;
  next();
});

// Role-based access control enforced on the server for every protected route.
const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new AppError(403, 'You do not have permission to do this.'));

module.exports = { authenticate, authorize };
