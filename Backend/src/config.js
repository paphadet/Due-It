// ค่าตั้งค่าของแอป อ่านจาก .env (ถ้าไม่ได้ตั้งจะใช้ค่าเริ่มต้น)
const env = process.env;

export const config = {
  port: Number(env.PORT) || 4000,
  clientOrigin: (env.CLIENT_ORIGIN || 'http://localhost:5173').replace(/\/+$/, ''),
  // โซนเวลาที่ใช้คิดว่า "วันนี้" คือวันไหน (กำหนดส่ง, งานเลยกำหนด, ปฏิทิน)
  timeZone: env.APP_TIMEZONE || 'Asia/Bangkok',
  // SMTP สำหรับส่งอีเมลคำเชิญ (ดู lib/mailer.js)
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 465,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
  },
  mailFrom: env.MAIL_FROM || '',
};
