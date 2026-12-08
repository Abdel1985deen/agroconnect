const nodemailer = require('nodemailer');
const cfg = require('./config');
let transporter = null;
if (cfg.SMTP_HOST && cfg.SMTP_USER) {
  transporter = nodemailer.createTransport({
    host: cfg.SMTP_HOST, port: 465, secure: true,
    auth: { user: cfg.SMTP_USER, pass: cfg.SMTP_PASS }
  });
}
// Envoie un e-mail ; sans SMTP configuré, le message est simplement affiché dans la console.
async function sendMail({ to, subject, text, replyTo }) {
  if (!transporter) { console.log(`[MAIL simulé] à ${to} — ${subject}\n${text}\n`); return false; }
  try {
    await transporter.sendMail({ from: `"${cfg.APP_NAME}" <${cfg.SMTP_USER}>`, to, subject, text, replyTo });
    return true;
  } catch (e) { console.log('Erreur e-mail :', e.message); return false; }
}
module.exports = { sendMail };
