const rateLimit = require('express-rate-limit');

exports.makeLimiter = ({ windowMs, max, message }) => rateLimit({
  windowMs, max, standardHeaders: true, legacyHeaders: false,
  message: { status: 'error', message: message || 'Too many requests. Please try again later.' }
});
