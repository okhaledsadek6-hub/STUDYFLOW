const http = require('http');
const env = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');
const socket = require('./services/socket');
const reminders = require('./services/reminders');

async function main() {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set.');
  if (!env.jwtSecret || env.jwtSecret.length < 16) throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  await connectDB();
  const server = http.createServer(createApp());
  socket.init(server);
  reminders.schedule();
  server.listen(env.port, () => console.log(`STUDYFLOW API listening on port ${env.port}`));
}

main().catch(err => { console.error('Startup failed:', err.message); process.exit(1); });
