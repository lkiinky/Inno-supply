import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, isEmail, hashPassword, checkNewPassword, logAction, HttpError, ROLES } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// ผู้ใช้ทั้งหมด (ผู้ดูแลเท่านั้น)
export const GET = adminRoute(async (req, ctx, me) => json(await query(
  `SELECT u.id, u.email, u.name, u.role, u.phone, u.active, u.created_at,
          CASE WHEN u.role <> 'super' OR $1::boolean THEN u.last_login_at END AS last_login_at,
          (SELECT COUNT(*)::int FROM sales s WHERE s.created_by = u.id) AS docs
     FROM users u ORDER BY u.active DESC, u.role, u.name`, [me.role === 'super'])), { role: 'admin' });

// เพิ่มผู้ใช้ { email, name, role, password }
export const POST = adminRoute(async (req, ctx, me) => {
  const b = await readBody(req);
  const email = str(b.email, 120).toLowerCase();
  const name = str(b.name, 60);
  if (!isEmail(email)) throw new HttpError(400, 'อีเมลไม่ถูกต้อง');
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อ');
  const role = ROLES[b.role] ? b.role : 'staff';
  const phone = str(b.phone, 30) || null;
  const pw = checkNewPassword(b.password);
  const [dup] = await query('SELECT 1 FROM users WHERE email=$1', [email]);
  if (dup) throw new HttpError(409, 'อีเมลนี้มีผู้ใช้แล้ว');
  const [u] = await query(
    'INSERT INTO users (email, name, password_hash, role, phone) VALUES ($1,$2,$3,$4,$5) RETURNING id, email, name, role, phone, active',
    [email, name, hashPassword(pw), role, phone]);
  await logAction(me, 'user_create', { entity: 'user', id: u.id, summary: `${name} <${email}> (${ROLES[role]})` });
  return json(u, 201);
}, { role: 'admin' });
