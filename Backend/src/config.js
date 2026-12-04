const env = process.env;

export const config = {
  port: Number(env.PORT) || 4000,
  clientOrigin: (env.CLIENT_ORIGIN || 'http://localhost:5173').replace(/\/+$/, ''),
  // "Today" for due dates, overdue checks and calendars.
  timeZone: env.APP_TIMEZONE || 'Asia/Bangkok',
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 465,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
  },
  mailFrom: env.MAIL_FROM || '',
};
