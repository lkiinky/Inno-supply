// /api/auth
//   GET                         -> ผู้ใช้ที่ล็อกอินอยู่ { user } | { user:null, setup:true เมื่อยังไม่มีผู้ใช้ }
//   POST { action:'login', email, password }
//   POST { action:'logout' }
//   POST { action:'setup', setup_password, email, name, password }   (สร้างผู้ดูแลคนแรก ใช้ได้ครั้งเดียว)
//   POST { action:'password', current, password }                     (เปลี่ยนรหัสตัวเอง)
//   POST { action:'profile', name, phone }                            (แก้ชื่อ/เบอร์ตัวเอง — เบอร์ขึ้นบนเอกสารที่ออก)
import { query } from '@/lib/db';
import {
  json, HttpError, readBody, str, isEmail, currentUser, createSession, clearSessionCookie, destroySession,
  hashPassword, verifyPassword, checkNewPassword, sharedSecretOk, checkLock, recordFail, clearFails, logAction,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

const fail = (e) => {
  const status = e.status || 500;
  if (status >= 500) console.error(e);
  return json({ error: e.message || 'เกิดข้อผิดพลาด' }, status);
};

export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (user) return json({ user });
    const [{ n }] = await query('SELECT COUNT(*)::int AS n FROM users');
    return json({ user: null, setup: n === 0 });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req) {
  try {
    const b = await readBody(req);

    if (b.action === 'login') {
      const email = str(b.email, 120).toLowerCase();
      await checkLock(req, email);
      const [u] = await query('SELECT id, email, name, role, phone, password_hash, active FROM users WHERE email=$1', [email]);
      if (!u || !u.active || !verifyPassword(b.password, u.password_hash)) await recordFail(req, email);
      await clearFails(req, email);
      await query('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]);
      const cookie = await createSession(u.id);
      const user = { id: u.id, email: u.email, name: u.name, role: u.role, phone: u.phone };
      await logAction(user, 'login');
      return json({ user }, 200, { 'Set-Cookie': cookie });
    }

    if (b.action === 'logout') {
      const user = await currentUser(req);
      await destroySession(req);
      if (user) await logAction(user, 'logout');
      return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
    }

    if (b.action === 'setup') {
      const [{ n }] = await query('SELECT COUNT(*)::int AS n FROM users');
      if (n > 0) throw new HttpError(409, 'ตั้งค่าผู้ดูแลคนแรกไปแล้ว — เข้าสู่ระบบด้วยอีเมล');
      await checkLock(req, 'setup');
      if (!process.env.ADMIN_PASSWORD) throw new HttpError(500, 'ยังไม่ได้ตั้งค่า ADMIN_PASSWORD ใน Vercel');
      if (!sharedSecretOk(b.setup_password, process.env.ADMIN_PASSWORD)) await recordFail(req, 'setup');
      const email = str(b.email, 120).toLowerCase();
      const name = str(b.name, 60);
      if (!isEmail(email)) throw new HttpError(400, 'อีเมลไม่ถูกต้อง');
      if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อ');
      const pw = checkNewPassword(b.password);
      const [u] = await query(
        `INSERT INTO users (email, name, password_hash, role, last_login_at) VALUES ($1,$2,$3,'admin', now()) RETURNING id, email, name, role, phone`,
        [email, name, hashPassword(pw)]);
      const cookie = await createSession(u.id);
      await logAction(u, 'setup', { entity: 'user', id: u.id, summary: 'สร้างผู้ดูแลคนแรก ' + email });
      return json({ user: u }, 201, { 'Set-Cookie': cookie });
    }

    if (b.action === 'password') {
      const user = await currentUser(req);
      if (!user) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
      const [u] = await query('SELECT password_hash FROM users WHERE id=$1', [user.id]);
      if (!verifyPassword(b.current, u.password_hash)) throw new HttpError(400, 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
      const pw = checkNewPassword(b.password);
      await query('UPDATE users SET password_hash=$2 WHERE id=$1', [user.id, hashPassword(pw)]);
      await logAction(user, 'password', { entity: 'user', id: user.id, summary: 'เปลี่ยนรหัสผ่านตัวเอง' });
      return json({ ok: true });
    }

    if (b.action === 'profile') {
      const user = await currentUser(req);
      if (!user) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
      const name = str(b.name, 60);
      if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อ');
      const phone = str(b.phone, 30) || null;
      const [u] = await query('UPDATE users SET name=$2, phone=$3 WHERE id=$1 RETURNING id, email, name, role, phone', [user.id, name, phone]);
      await logAction(u, 'profile', { entity: 'user', id: u.id, summary: `แก้ข้อมูลตัวเอง: ${name}${phone ? ' · ' + phone : ''}` });
      return json({ user: u });
    }

    throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  } catch (e) {
    return fail(e);
  }
}
