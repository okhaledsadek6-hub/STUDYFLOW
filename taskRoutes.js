const router = require('express').Router();
const Task = require('../models/Task');
const auth = require('../middleware/auth');
router.use(auth);


router.get('/', async (req, res) => {
  try { res.json(await Task.find({ user: req.userId }).sort({ dueDate: 1, createdAt: -1 })); }
  catch { res.status(500).json({ message: 'Could not load tasks.' }); }
});

router.post('/', async (req, res) => {
  try {
    const { title, subject, dueDate, priority } = req.body;
    if (!title?.trim()) return res.status(400).json({ message: 'Task title is required.' });
    const task = await Task.create({ user: req.userId, title: title.trim(), subject, dueDate: dueDate || null, priority });
    res.status(201).json(task);
  } catch { res.status(500).json({ message: 'Could not create task.' }); }
});
router.put('/:id', async (req, res) => {
  try {
    const allowed = ['title', 'subject', 'dueDate', 'priority', 'completed'];
    const updates = {};
    allowed.forEach(key => { if (req.body[key] !== undefined) updates[key] = req.body[key]; });
    const task = await Task.findOneAndUpdate({ _id: req.params.id, user: req.userId }, updates, { new: true, runValidators: true });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json(task);
  } catch { res.status(400).json({ message: 'Could not update task.' }); }
});
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json({ message: 'Task deleted.' });
  } catch { res.status(500).json({ message: 'Could not delete task.' }); }
});
module.exports = router;
