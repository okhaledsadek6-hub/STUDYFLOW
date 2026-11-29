const mongoose = require('mongoose');

// Cached connection so serverless invocations reuse it.
let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  if (!cached.promise) cached.promise = mongoose.connect(process.env.MONGO_URI, { bufferCommands: false });
  try { cached.conn = await cached.promise; } catch (e) { cached.promise = null; throw e; }
  return cached.conn;
}

module.exports = connectDB;
