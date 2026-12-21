// ระบบผู้ใช้หลังบ้าน: ล็อกอินด้วยอีเมล + รหัสผ่าน (session cookie), สิทธิ์ admin/staff, บันทึกการใช้งาน
import crypto from 'node:crypto';
import { query } from '@/lib/db';

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// บทบาทที่ "ตั้งให้กันได้" ในหน้าผู้ใช้ (super ตั้งได้จากฐานข้อมูลเท่านั้น ไม่โผล่ใน UI)
export const ROLES = { admin: 'ผู้ดูแล', staff: 'พนักงาน', accountant: 'บัญชี' };
// ลำดับชั้นสิทธิ์: super (Super Admin) > admin (ผู้ดูแล) > staff (พนักงาน) · accountant (บัญชี) = ดูอย่างเดียว เทียบเท่า staff แต่แก้ไขไม่ได้
const ROLE_RANK = { accountant: 1, staff: 1, admin: 2, super: 3 };
export const roleAtLeast = (userRole, need) => (ROLE_RANK[userRole] || 0) >= (ROLE_RANK[need] || 0);
// บัญชี = ดูอย่างเดียว: อนุญาตเฉพาะ GET ในทุก API หลังบ้าน (แก้/สร้าง/ลบ ไม่ได้)
export const isReadonlyRole = (role) => role === 'accountant';
export const SESSION_COOKIE = 'inno_session';
const SESSION_DAYS = 14;

// ---------- รหัสผ่าน ----------
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 32);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  const [alg, saltHex, hashHex] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(String(pw), Buffer.from(saltHex, 'hex'), 32);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
export function checkNewPassword(pw) {
  const s = String(pw || '');
  if (s.length < 8) throw new HttpError(400, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร');
  if (/[฀-๿]/.test(s)) throw new HttpError(400, 'รหัสผ่านมีตัวอักษรไทย — เปลี่ยนเป็นภาษาอังกฤษก่อน');
  return s;
}
// เทียบรหัสตั้งต้นจาก ENV แบบเวลาคงที่
export function sharedSecretOk(given, expected) {
  if (!given || !expected) return false;
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// ---------- session ----------
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function cookieOf(req, name) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}
const secure = () => (process.env.VERCEL ? '; Secure' : '');

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '${SESSION_DAYS} days')`,
    [sha(token), userId]);
  // ลบ session หมดอายุทิ้งเป็นครั้งคราว
  query('DELETE FROM sessions WHERE expires_at < now()').catch(() => {});
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure()}`;
}
export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure()}`;
}
export async function destroySession(req) {
  const t = cookieOf(req, SESSION_COOKIE);
  if (t) await query('DELETE FROM sessions WHERE token_hash=$1', [sha(t)]).catch(() => {});
}

export async function currentUser(req) {
  const t = cookieOf(req, SESSION_COOKIE);
  if (!t) return null;
  const [u] = await query(
    `SELECT u.id, u.email, u.name, u.role, u.phone FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash=$1 AND s.expires_at > now() AND u.active`, [sha(t)]);
  return u || null;
}

// ใช้ใน API: ต้องล็อกอิน (และต้องเป็น admin ถ้ากำหนด)
export async function requireUser(req, { role } = {}) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
  if (role && !roleAtLeast(u.role, role)) throw new HttpError(403, role === 'super' ? 'เฉพาะ Super Admin' : 'เฉพาะผู้ดูแลระบบ');
  return u;
}

// ครอบ handler: ตรวจผู้ใช้ + แปลง error เป็น JSON  —  handler(req, ctx, user)
export function adminRoute(handler, opts = {}) {
  return async (req, ctx) => {
    try {
      const user = await requireUser(req, opts);
      // บัญชี = ดูอย่างเดียว: บล็อกทุกคำขอที่ไม่ใช่ GET (สร้าง/แก้/ลบ) ทั่วทั้งหลังบ้าน
      if (isReadonlyRole(user.role) && req.method !== 'GET') throw new HttpError(403, 'บัญชีดูข้อมูลได้อย่างเดียว ไม่สามารถแก้ไขได้');
      return await handler(req, ctx, user);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      return json({ error: e.message || 'เกิดข้อผิดพลาด' }, status);
    }
  };
}

// ---------- บันทึกการใช้งาน ----------
// อีเมลนักพัฒนา (ตั้งที่ Vercel > DEV_NO_LOG_EMAILS, คั่นด้วยจุลภาค) — ไม่บันทึกประวัติการแก้ไข
// แต่ยังบันทึก login/logout/setup เสมอ เพื่อความปลอดภัย
const DEV_EMAILS = new Set((process.env.DEV_NO_LOG_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
const ALWAYS_LOG = new Set(['login', 'logout', 'setup']);

export async function logAction(user, action, { entity = null, id = null, summary = null } = {}) {
  if (user?.email && DEV_EMAILS.has(user.email.toLowerCase()) && !ALWAYS_LOG.has(action)) return;
  try {
    await query('INSERT INTO audit_log (user_id, user_name, action, entity, entity_id, summary) VALUES ($1,$2,$3,$4,$5,$6)',
      [user?.id || null, user?.name || null, action, entity, id, summary ? String(summary).slice(0, 500) : null]);
  } catch (e) {
    console.error('audit log failed', e);
  }
}

// ---------- กันเดารหัสผ่าน ----------
// ผิด 5 ครั้งต่อเครื่อง/อีเมล -> ล็อก 15 นาที · ผิด 30 ครั้งต่อ IP -> ล็อกทั้งเครือข่าย
const LOCK_MIN = 15;
const LIMITS = { d: 5, e: 5, ip: 30 };
const clientIp = (req) =>
  (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';

function failKeys(req, email) {
  const dev = (req.headers.get('x-device') || '').replace(/[^\w-]/g, '').slice(0, 64);
  const ip = clientIp(req);
  return { d: 'd:' + (dev || 'ip-' + ip), e: 'e:' + String(email || '').toLowerCase(), ip: 'ip:' + ip };
}

export async function checkLock(req, email) {
  const k = failKeys(req, email);
  const rows = await query('SELECT ip AS key, locked_until FROM auth_fail WHERE ip = ANY($1) AND locked_until > now()', [[k.d, k.e, k.ip]]);
  if (rows.length) {
    const mins = Math.max(1, Math.ceil((new Date(rows[0].locked_until) - Date.now()) / 60000));
    throw new HttpError(429, `ใส่รหัสผิดหลายครั้ง ระบบล็อกชั่วคราว ลองใหม่อีก ${mins} นาที`);
  }
}

export async function recordFail(req, email) {
  const k = failKeys(req, email);
  const bump = (key) => query(
    `INSERT INTO auth_fail (ip, fails, updated_at) VALUES ($1, 1, now())
     ON CONFLICT (ip) DO UPDATE SET
       fails = CASE WHEN auth_fail.updated_at < now() - interval '${LOCK_MIN} minutes' THEN 1 ELSE auth_fail.fails + 1 END,
       updated_at = now()
     RETURNING fails`, [key]).then((r) => r[0].fails);
  const [fd, fe, fi] = await Promise.all([bump(k.d), bump(k.e), bump(k.ip)]);
  const lockIt = (key) => query(`UPDATE auth_fail SET locked_until = now() + interval '${LOCK_MIN} minutes', fails = 0 WHERE ip=$1`, [key]);
  if (fi >= LIMITS.ip) { await lockIt(k.ip); throw new HttpError(429, `มีการใส่รหัสผิดจากเครือข่ายนี้หลายครั้ง ระบบล็อกชั่วคราว ${LOCK_MIN} นาที`); }
  if (fe >= LIMITS.e) { await lockIt(k.e); throw new HttpError(429, `ใส่รหัสผิด ${LIMITS.e} ครั้ง บัญชีนี้ถูกล็อกชั่วคราว ${LOCK_MIN} นาที`); }
  if (fd >= LIMITS.d) { await lockIt(k.d); throw new HttpError(429, `ใส่รหัสผิด ${LIMITS.d} ครั้ง เครื่องนี้ถูกล็อกชั่วคราว ${LOCK_MIN} นาที`); }
  throw new HttpError(401, `อีเมลหรือรหัสผ่านไม่ถูกต้อง (เหลือ ${LIMITS.d - Math.max(fd, fe)} ครั้งก่อนล็อก)`);
}

export async function clearFails(req, email) {
  const k = failKeys(req, email);
  await query('DELETE FROM auth_fail WHERE ip = ANY($1)', [[k.d, k.e]]).catch(() => {});
}

// ---------- ตัวช่วยอ่านข้อมูล ----------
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
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
