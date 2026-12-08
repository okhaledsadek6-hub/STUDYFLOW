const Notification = require('../models/Notification');
const { emitToUser } = require('./socket');

// Saves a notification and pushes it to the user's open browser tabs over WebSockets.
// Failures are logged, never thrown, so a notification problem cannot break the main request.
async function notify(userId, { type, message, link }) {
  try {
    const doc = await Notification.create({ user: userId, type, message, link });
    emitToUser(String(userId), 'notification', doc.toObject());
    return doc;
  } catch (err) { console.error('notify failed:', err.message); return null; }
}

async function notifyMany(userIds, payload) {
  if (!userIds.length) return;
  try {
    const docs = await Notification.insertMany(userIds.map(user => ({ user, ...payload })));
    docs.forEach(d => emitToUser(String(d.user), 'notification', d.toObject()));
  } catch (err) { console.error('notifyMany failed:', err.message); }
}

module.exports = { notify, notifyMany };
