const Assignment = require('../models/Assignment');
const Enrollment = require('../models/Enrollment');
const Submission = require('../models/Submission');
const { notifyMany } = require('./notify');
const { sendMail } = require('./mailer');

// For assignments due within 24h, remind every enrolled student who has not submitted yet.
async function runReminders(now = new Date()) {
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const due = await Assignment.find({ dueDate: { $gt: now, $lte: soon }, reminderSent: false }).populate('course', 'title code');
  let sent = 0;
  for (const a of due) {
    const enrolled = await Enrollment.find({ course: a.course._id, status: 'active' }).populate('user', 'name email active');
    const submitted = new Set((await Submission.find({ assignment: a._id }).distinct('student')).map(String));
    const targets = enrolled.map(e => e.user).filter(u => u && u.active && !submitted.has(String(u._id)));
    const message = `"${a.title}" (${a.course.code}) is due ${a.dueDate.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    await notifyMany(targets.map(u => u._id), { type: 'reminder', message, link: `/courses/${a.course._id}` });
    for (const u of targets) await sendMail({ to: u.email, subject: `Reminder: ${a.title} is due soon`, text: `Hi ${u.name},\n\n${message}.` });
    a.reminderSent = true;
    await a.save();
    sent += targets.length;
  }
  return sent;
}

function schedule() {
  if (process.env.VERCEL) {
    console.log('Skipping persistent node-cron schedule on Vercel serverless.');
    return null;
  }
  const cron = require('node-cron');
  const task = cron.schedule('0 * * * *', () => runReminders().catch(err => console.error('reminder job failed:', err.message)));
  console.log('Reminder job scheduled (hourly).');
  return task;
}

module.exports = { runReminders, schedule };
