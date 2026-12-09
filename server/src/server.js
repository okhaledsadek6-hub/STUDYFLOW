const http = require('http');
const env = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');
const socket = require('./services/socket');
const reminders = require('./services/reminders');

function validateEnv() {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set.');
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }
}

const app = createApp();

// Fast health check before DB connection middleware so cold starts/DB stalls don't block it
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Ensure DB connection is established before handling requests in serverless mode
app.use(async (req, res, next) => {
  try {
    validateEnv();
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

async function startLocalServer() {
  validateEnv();
  await connectDB();
  const server = http.createServer(app);
  socket.init(server);
  reminders.schedule();
  server.listen(env.port, () => console.log(`STUDYFLOW API listening on port ${env.port}`));
}

if (require.main === module) {
  startLocalServer().catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
}

module.exports = app;