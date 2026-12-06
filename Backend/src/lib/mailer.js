// ส่งอีเมลผ่าน SMTP ด้วย nodemailer (ตอนนี้ใช้ส่งอีเมลคำเชิญเข้าโปรเจกต์อย่างเดียว)
// อีเมลยืนยันตอนสมัครและอีเมลรีเซ็ตรหัสผ่าน Supabase Auth ส่งเอง ไม่ได้ผ่านไฟล์นี้
import nodemailer from 'nodemailer';
import { config } from '../config.js';

const { host, port, user, pass } = config.smtp;

// ถ้าไม่ได้ตั้งค่า SMTP อีเมลจะถูกพิมพ์ออกทาง console แทน
// ตอนพัฒนาจะได้ยังคัดลอกลิงก์คำเชิญไปใช้ได้
const transporter =
  host && user ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }) : null;

// ส่งอีเมล คืน true ถ้าส่งจริง หรือ false ถ้าแค่พิมพ์ลง console
export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    const body = text.replace(/^/gm, '    ');
    console.log(`\n[mail] SMTP is not set up, so this email was not sent.\n  To: ${to}\n  Subject: ${subject}\n${body}\n`);
    return false;
  }
  await transporter.sendMail({ from: config.mailFrom || user, to, subject, text, html });
  return true;
}

// กันอักขระพิเศษก่อนใส่ข้อความลงใน HTML ของอีเมล
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
