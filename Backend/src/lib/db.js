// ดึง data ออกจากผลลัพธ์ของ Supabase ถ้ามี error ให้ throw ออกไป
export function must({ data, error }) {
  if (error) throw error;
  return data;
}

// ตัดค่าซ้ำและค่า null/undefined ออกจาก array
export const unique = (values) => [...new Set(values.filter((v) => v !== null && v !== undefined))];
