// error ที่มี HTTP status ติดมาด้วย ตัว errorHandler จะส่งกลับเป็น { error, field? }
export class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

// ทางลัดสร้าง error ตาม status ที่ใช้บ่อย
export const badRequest = (message, field) => new HttpError(400, message, field);
export const forbidden = (message = 'You do not have permission to do that.') => new HttpError(403, message);
export const notFound = (message = 'Not found.') => new HttpError(404, message);
export const conflict = (message, field) => new HttpError(409, message, field);
