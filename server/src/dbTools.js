// Import / export the demo database as JSON files (MongoDB Extended JSON).
//   npm run db:import    loads ../database/*.json into MongoDB (replaces existing data)
//   npm run db:export    writes the current database to ../database/*.json
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('./config/env');
const connectDB = require('./config/db');

const DIR = path.join(__dirname, '..', '..', 'database');
const COLLECTIONS = ['users', 'courses', 'enrollments', 'assignments', 'submissions', 'studygroups', 'notifications', 'refreshtokens'];
const { EJSON } = mongoose.mongo.BSON;

async function importDb() {
  if (env.nodeEnv === 'production' && !process.argv.includes('--force')) throw new Error('Refusing to import in production without --force.');
  for (const name of COLLECTIONS) {
    const file = path.join(DIR, `${name}.json`);
    if (!fs.existsSync(file)) { console.log(`skip ${name} (no file)`); continue; }
    const docs = EJSON.parse(fs.readFileSync(file, 'utf8'));
    if (name === 'users') {
      for (const u of docs) {
        if (!u.passwordHash && u.demoPassword) u.passwordHash = await bcrypt.hash(u.demoPassword, env.bcryptRounds);
        delete u.demoPassword;
      }
    }
    const col = mongoose.connection.collection(name);
    await col.deleteMany({});
    if (docs.length) await col.insertMany(docs);
    console.log(`imported ${docs.length} -> ${name}`);
  }
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
}

async function exportDb() {
  fs.mkdirSync(DIR, { recursive: true });
  for (const name of COLLECTIONS) {
    const docs = await mongoose.connection.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(DIR, `${name}.json`), EJSON.stringify(docs, { relaxed: false }, 1));
    console.log(`exported ${docs.length} <- ${name}`);
  }
}

(async () => {
  const mode = process.argv[2];
  if (!['import', 'export'].includes(mode)) throw new Error('Usage: node src/dbTools.js import|export');
  await connectDB();
  // load models so indexes can be created after an import
  ['User', 'Course', 'Enrollment', 'Assignment', 'Submission', 'StudyGroup', 'Notification', 'RefreshToken'].forEach(m => require(`./models/${m}`));
  await (mode === 'import' ? importDb() : exportDb());
  await mongoose.disconnect();
})().catch(err => { console.error(err.message); process.exit(1); });
