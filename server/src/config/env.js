require('dotenv').config();
const path = require('path');

const num = (v, d) => (Number(v) > 0 ? Number(v) : d);
const nodeEnv = process.env.NODE_ENV || 'development';

module.exports = {
  nodeEnv,
  port: num(process.env.PORT, 5000),
  get mongoUri() {
    return process.env.MONGO_URI;
  },
  jwtSecret: process.env.JWT_SECRET,
  accessTtl: '15m',
  refreshTtlMs: 7 * 24 * 60 * 60 * 1000,
  bcryptRounds: num(process.env.BCRYPT_ROUNDS, 12),
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim()).filter(Boolean),
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  cookieSecure: nodeEnv === 'production',
  rateMax: num(process.env.RATE_LIMIT_MAX, 300),
  authRateMax: num(process.env.AUTH_RATE_MAX, 20),
  uploadDir: process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
  maxFileBytes: 5 * 1024 * 1024
};