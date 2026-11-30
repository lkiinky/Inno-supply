import crypto from 'node:crypto';

export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function passwordOk(given, expected) {
  if (!given || !expected) return false;
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

export function requireAdmin(req) {
  if (!process.env.ADMIN_PASSWORD) throw new HttpError(500, 'ยังไม่ได้ตั้งค่า ADMIN_PASSWORD ใน Vercel');
  const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!passwordOk(auth, process.env.ADMIN_PASSWORD)) throw new HttpError(401, 'รหัสผ่านไม่ถูกต้อง');
}

// ครอบ handler: ตรวจรหัส + แปลง error เป็น JSON
export function adminRoute(handler) {
  return async (req, ctx) => {
    try {
      requireAdmin(req);
      return await handler(req, ctx);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      return json({ error: e.message || 'เกิดข้อผิดพลาด' }, status);
    }
  };
}

export async function readBody(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'ข้อมูลไม่ถูกต้อง');
  }
}

export const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
export function int(v, { min = -1e9, max = 1e9, name = 'จำนวน' } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, name + 'ไม่ถูกต้อง');
  return n;
}
export function money(v, name = 'ราคา') {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e10) throw new HttpError(400, name + 'ไม่ถูกต้อง');
  return Math.round(n * 100); // สตางค์
}
