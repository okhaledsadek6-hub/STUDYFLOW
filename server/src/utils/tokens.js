const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

const hashToken = t => crypto.createHash('sha256').update(t).digest('hex');
const signAccess = user => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.accessTtl });
const newRefreshToken = () => {
  const raw = crypto.randomBytes(48).toString('base64url');
  return { raw, hash: hashToken(raw) };
};

module.exports = { hashToken, signAccess, newRefreshToken };
