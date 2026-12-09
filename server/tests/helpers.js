const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
require('../src/models/Course');
require('../src/models/Enrollment');
require('../src/models/Assignment');
require('../src/models/Submission');
require('../src/models/StudyGroup');
require('../src/models/Notification');
require('../src/models/RefreshToken');
const { signAccess } = require('../src/utils/tokens');

let mongod;
let counter = 0;

async function connect() {
  mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri();
  await connectDB();
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
}

async function disconnect() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function reset() {
  await Promise.all(Object.values(mongoose.connection.collections).map(c => c.deleteMany({})));
}

// Creates a user directly in the database and returns it with a valid access token.
async function makeUser(role = 'student', extra = {}) {
  counter += 1;
  const user = await User.create({
    name: `${role} ${counter}`, email: `${role}${counter}@test.dev`,
    passwordHash: await bcrypt.hash('Passw0rd1', 4), role, ...extra
  });
  return { user, token: signAccess(user) };
}

const bearer = token => ({ Authorization: `Bearer ${token}` });

module.exports = { connect, disconnect, reset, makeUser, bearer };