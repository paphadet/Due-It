// สร้างแอป Express: ตั้งค่า CORS และ JSON, ผูกเส้นทาง /api ทั้งหมด และตัวจัดการ error
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { supabaseAdmin } from './lib/supabase.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

// เช็กว่าต่อ Supabase ได้ และรัน schema.sql แล้วหรือยัง
// คืน null ถ้าทุกอย่างปกติ ถ้ามีปัญหาจะคืนข้อความบอกนักพัฒนา
// (ต้อง select จริง ใช้ HEAD request ไม่ได้ เพราะถ้าไม่มีตาราง supabase-js จะไม่รายงานเป็น error)
export async function databaseProblem() {
  for (const table of ['profiles', 'projects', 'notifications']) {
    const { error } = await supabaseAdmin.from(table).select('id').limit(1);
    if (error?.code === 'PGRST205' || error?.code === '42P01') {
      return `Table public.${table} is missing. Run Backend/supabase/schema.sql in the Supabase SQL Editor of the project in SUPABASE_URL.`;
    }
    if (error) return error.message || 'Could not reach Supabase.';
  }
  return null;
}

// ประกอบแอป Express (เทสต์เรียกฟังก์ชันนี้ตรงๆ ได้)
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  // เช็กสถานะเซิร์ฟเวอร์และการเชื่อมต่อฐานข้อมูล
  app.get('/api/health', async (_req, res) => {
    const problem = await databaseProblem();
    if (problem) return res.status(503).json({ ok: false, supabase: problem });
    res.json({ ok: true, supabase: 'connected' });
  });

  app.use('/api', apiRoutes);
  // เส้นทาง /api ที่ไม่มีอยู่ ตอบ 404
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use(errorHandler);
  return app;
}

// บน Vercel จะรัน default export ของไฟล์นี้เป็น serverless function ตัวเดียว
// ส่วนในเครื่อง src/server.js จะเป็นคนเรียก app.listen()
export default createApp();
