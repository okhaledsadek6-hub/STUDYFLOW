const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const pages = require('./pages');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', async (req, res, next) => {
  try { await connectDB(); next(); }
  catch (err) { console.error(err.message); res.status(500).json({ message: 'Database connection failed.' }); }
});
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.get('/api', (req, res) => res.json({ message: 'STUDYFLOW API is running' }));

// Serve the embedded frontend files.
app.get('/', (req, res) => res.redirect('/login.html'));
app.get(/^\/[^/]+\.(html|js|css)$/, (req, res, next) => {
  const body = pages.files[req.path];
  if (body === undefined) return next();
  res.type(pages.types[path.extname(req.path)]).send(body);
});

module.exports = app;
