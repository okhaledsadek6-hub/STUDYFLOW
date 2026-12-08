// Sends email through SMTP when configured; otherwise just logs the message.
let transporter;

async function sendMail({ to, subject, text }) {
  try {
    if (!process.env.SMTP_HOST) { console.log(`[mail:not-configured] to=${to} subject="${subject}"`); return false; }
    if (!transporter) {
      transporter = require('nodemailer').createTransport({
        host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
      });
    }
    await transporter.sendMail({ from: process.env.MAIL_FROM || 'StudyFlow <no-reply@studyflow.dev>', to, subject, text });
    return true;
  } catch (err) { console.error('mail failed:', err.message); return false; }
}

module.exports = { sendMail };
