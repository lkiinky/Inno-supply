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

// ล็อกแยก 2 ระดับ (ตาราง auth_fail ใช้คอลัมน์ ip เป็น key):
//   'd:<เครื่อง>' ผิด 5 ครั้ง  -> ล็อกเฉพาะเครื่องนั้น (คนอื่นในออฟฟิศยังใช้ได้)
//   'ip:<IP>'     ผิด 30 ครั้ง -> ล็อกทั้ง IP (กันคนลองสุ่มรหัสโดยเปลี่ยนเครื่องไปเรื่อย ๆ)
const LOCK_MIN = 15;
const LIMITS = { d: 5, ip: 30 };
const clientIp = (req) =>
  (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';

function authKeys(req) {
  const dev = (req.headers.get('x-device') || '').replace(/[^\w-]/g, '').slice(0, 64);
  const ip = clientIp(req);
  return { d: 'd:' + (dev || 'ip-' + ip), ip: 'ip:' + ip };
}

// ตรวจรหัสผ่าน + ล็อกชั่วคราวเมื่อใส่ผิดติดกันหลายครั้ง (ข้ามได้ถ้ายังไม่มีฐานข้อมูล)
export async function requireAdmin(req) {
  if (!process.env.ADMIN_PASSWORD) throw new HttpError(500, 'ยังไม่ได้ตั้งค่า ADMIN_PASSWORD ใน Vercel');
  const hasDb = !!(process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.PGLITE_DIR);
  const keys = authKeys(req);
  const { query } = hasDb ? await import('@/lib/db') : {};

  let rows = [];
  if (hasDb) {
    rows = await query('SELECT ip AS key, locked_until, locked_until > now() AS locked FROM auth_fail WHERE ip = ANY($1)', [[keys.d, keys.ip]]);
    const locked = rows.find((r) => r.locked);
    if (locked) {
      const mins = Math.max(1, Math.ceil((new Date(locked.locked_until) - Date.now()) / 60000));
      throw new HttpError(429, locked.key === keys.ip
        ? `มีการใส่รหัสผิดจากเครือข่ายนี้หลายครั้ง ระบบล็อกชั่วคราว ลองใหม่อีก ${mins} นาที`
        : `ใส่รหัสผิดหลายครั้ง เครื่องนี้ถูกล็อกชั่วคราว ลองใหม่อีก ${mins} นาที`);
    }
  }

  const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!passwordOk(auth, process.env.ADMIN_PASSWORD)) {
    if (!hasDb) throw new HttpError(401, 'รหัสผ่านไม่ถูกต้อง');
    const bump = (key) => query(
      `INSERT INTO auth_fail (ip, fails, updated_at) VALUES ($1, 1, now())
       ON CONFLICT (ip) DO UPDATE SET
         fails = CASE WHEN auth_fail.updated_at < now() - interval '${LOCK_MIN} minutes' THEN 1 ELSE auth_fail.fails + 1 END,
         updated_at = now()
       RETURNING fails`, [key]).then((r) => r[0].fails);
    const [fd, fi] = await Promise.all([bump(keys.d), bump(keys.ip)]);
    const lockIt = (key) => query(`UPDATE auth_fail SET locked_until = now() + interval '${LOCK_MIN} minutes', fails = 0 WHERE ip=$1`, [key]);
    if (fi >= LIMITS.ip) {
      await lockIt(keys.ip);
      throw new HttpError(429, `มีการใส่รหัสผิดจากเครือข่ายนี้หลายครั้ง ระบบล็อกชั่วคราว ${LOCK_MIN} นาที`);
    }
    if (fd >= LIMITS.d) {
      await lockIt(keys.d);
      throw new HttpError(429, `ใส่รหัสผิด ${LIMITS.d} ครั้ง เครื่องนี้ถูกล็อกชั่วคราว ${LOCK_MIN} นาที`);
    }
    throw new HttpError(401, `รหัสผ่านไม่ถูกต้อง (เหลือ ${LIMITS.d - fd} ครั้งก่อนล็อก)`);
  }
  // ล้างตัวนับผิดของเครื่องนี้เมื่อเข้าได้ (ตัวนับของ IP ปล่อยให้หมดอายุเอง)
  if (rows.some((r) => r.key === keys.d)) await query('DELETE FROM auth_fail WHERE ip=$1', [keys.d]).catch(() => {});
}

// ครอบ handler: ตรวจรหัส + แปลง error เป็น JSON
export function adminRoute(handler) {
  return async (req, ctx) => {
    try {
      await requireAdmin(req);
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
