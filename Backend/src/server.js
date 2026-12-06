// รันเซิร์ฟเวอร์ในเครื่อง (npm run dev / npm start): โหลด .env, เปิดพอร์ต แล้วเช็กว่าฐานข้อมูลพร้อมหรือยัง
import 'dotenv/config';
import { config } from './config.js';
import app, { databaseProblem } from './app.js';

app.listen(config.port, async () => {
  console.log(`DueIt API listening on http://localhost:${config.port}`);
  const problem = await databaseProblem().catch((err) => err.message);
  if (problem) console.warn(`⚠️  Database not ready: ${problem}`);
});
