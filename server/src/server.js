const express = require('express');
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

// Ensure DB connection is established for API routes (skip /api/health)
app.use(async (req, res, next) => {
  if (req.path === '/api/health') return next();
  try {
    validateEnv();
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});