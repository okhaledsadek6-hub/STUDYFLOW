const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let cached = globalThis.__studyflowMongoose;
if (!cached) {
  cached = globalThis.__studyflowMongoose = { conn: null, promise: null };
}

async function connectDB() {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set');
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(env.mongoUri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
      })
      .then((m) => {
        console.log('MongoDB connected');
        return m.connection;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = connectDB;