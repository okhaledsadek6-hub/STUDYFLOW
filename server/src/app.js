const express = require('express');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const connectDB = require('./config/db');
const openapi = require('./docs/openapi');
const sanitizeBody = require('./middleware/sanitize');
const { makeLimiter } = require('./middleware/rateLimit');
const { AppError, notFound, errorHandler } = require('./middleware/error');
const health = require('./routes/health');
const v1 = require('./routes/v1');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Swagger UI needs inline scripts, so it is mounted before helmet's strict CSP.
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    credentials: true,
    origin(origin, cb) {
      // No Origin header = same-origin or non-browser client. Browsers must come from CORS_ORIGIN.
      if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
      cb(new AppError(403, 'Origin not allowed by CORS.'));
    }
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());   // strips $ and . operators from input (NoSQL injection)
  app.use(sanitizeBody);      // strips HTML/script from strings (stored XSS)
  app.use('/api', makeLimiter({ windowMs: 15 * 60 * 1000, max: env.rateMax }));

  app.use('/uploads', express.static(env.uploadDir, { setHeaders: res => res.setHeader('Content-Disposition', 'attachment') }));
  app.get('/api/health', health);

  // Connect to DB only for /api/v1 routes so /api/health responds immediately
  app.use('/api/v1', async (req, res, next) => {
    try {
      if (!env.mongoUri) throw new Error('MONGO_URI is not set.');
      if (!env.jwtSecret || env.jwtSecret.length < 16) {
        throw new Error('JWT_SECRET must be set and at least 16 characters long.');
      }
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  }, v1);

  // Demo mode: after `npm run build` in client/, the API also serves the React app on the same port.
  const dist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/^\/(?!api|uploads|socket\.io).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;