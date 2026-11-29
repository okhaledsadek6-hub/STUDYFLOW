const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');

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
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.redirect('/login.html'));

module.exports = app;
