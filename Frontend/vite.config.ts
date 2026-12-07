// ตั้งค่า Vite: React + Tailwind และพอร์ตของ dev server
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // ตอนพัฒนา ส่งต่อทุก request ที่ขึ้นต้นด้วย /api ไปที่ Backend (localhost:4000)
    proxy: { '/api': 'http://localhost:4000' },
  },
});
