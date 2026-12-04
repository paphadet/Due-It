import nodemailer from 'nodemailer';
import { config } from '../config.js';

const { host, port, user, pass } = config.smtp;

// Without SMTP settings, emails are printed to the console instead so the
// invitation link can still be copied during development.
const transporter =
  host && user ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }) : null;

/** Sends an email. Resolves true if it was sent, false if only logged. */
export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    const body = text.replace(/^/gm, '    ');
    console.log(`\n[mail] SMTP is not set up, so this email was not sent.\n  To: ${to}\n  Subject: ${subject}\n${body}\n`);
    return false;
  }
  await transporter.sendMail({ from: config.mailFrom || user, to, subject, text, html });
  return true;
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
