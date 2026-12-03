import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, int, hashPassword, checkNewPassword, logAction, HttpError, ROLES, roleAtLeast } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// แก้ผู้ใช้ { name?, phone?, role?, active?, password? }  (ผู้ดูแลเท่านั้น)
export const PATCH = adminRoute(async (req, ctx, me) => {
  const id = int((await ctx.params).id, { min: 1, name: 'ผู้ใช้' });
  const b = await readBody(req);
  const [cur] = await query('SELECT * FROM users WHERE id=$1', [id]);
  if (!cur) throw new HttpError(404, 'ไม่พบผู้ใช้');
  // บัญชี Super Admin แก้ไข/ปิดได้เฉพาะ Super Admin ด้วยกัน (admin ทั่วไปลดสิทธิ์ไม่ได้)
  if (cur.role === 'super' && me.role !== 'super') throw new HttpError(403, 'บัญชี Super Admin แก้ไขได้เฉพาะ Super Admin');
  const name = b.name !== undefined ? str(b.name, 60) : cur.name;
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อ');
  const phone = b.phone !== undefined ? str(b.phone, 30) || null : cur.phone;
  // super ตั้งผ่าน UI ไม่ได้ (ROLES มีแค่ admin/staff) — ถ้าเป็น super อยู่แล้วและไม่ได้ส่ง role ใหม่ ให้คงไว้
  const role = b.role !== undefined ? (ROLES[b.role] ? b.role : cur.role) : cur.role;
  const active = b.active !== undefined ? b.active === true : cur.active;
  if (id === me.id && (!roleAtLeast(role, 'admin') || !active)) throw new HttpError(400, 'ลดสิทธิ์หรือปิดบัญชีตัวเองไม่ได้');
  if (cur.role === 'admin' && (role !== 'admin' || !active)) {
    const [{ n }] = await query(`SELECT COUNT(*)::int AS n FROM users WHERE role='admin' AND active AND id<>$1`, [id]);
    if (!n) throw new HttpError(400, 'ต้องมีผู้ดูแลอย่างน้อย 1 คน');
  }
  const hash = b.password ? hashPassword(checkNewPassword(b.password)) : cur.password_hash;
  const [u] = await query(
    'UPDATE users SET name=$2, role=$3, active=$4, password_hash=$5, phone=$6 WHERE id=$1 RETURNING id, email, name, role, phone, active',
    [id, name, role, active, hash, phone]);
  // ปิดบัญชี / ตั้งรหัสใหม่ = ออกจากระบบทุกเครื่องของคนนั้น
  if (!active || b.password) await query('DELETE FROM sessions WHERE user_id=$1', [id]);
  const changes = [
    name !== cur.name && `ชื่อ → ${name}`,
    phone !== cur.phone && `เบอร์ → ${phone || '(ไม่มี)'}`,
    role !== cur.role && `สิทธิ์ → ${ROLES[role] || role}`,
    active !== cur.active && (active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'),
    b.password && 'ตั้งรหัสผ่านใหม่',
  ].filter(Boolean).join(', ');
  await logAction(me, 'user_update', { entity: 'user', id, summary: `${cur.email}: ${changes || 'ไม่มีการเปลี่ยนแปลง'}` });
  return json(u);
}, { role: 'admin' });
