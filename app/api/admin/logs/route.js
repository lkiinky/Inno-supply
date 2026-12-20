import { query } from '@/lib/db';
import { adminRoute, json, int } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// ประวัติการใช้งาน ?user=ID&action=xxx&before=ID (ทีละ 100 รายการ) — ผู้ดูแลเท่านั้น
export const GET = adminRoute(async (req, ctx, me) => {
  const sp = new URL(req.url).searchParams;
  const where = [];
  const params = [];
  // ตรวจสิทธิ์ก่อนแบ่งหน้า โดยอิงบทบาทปัจจุบันของเจ้าของประวัติ
  if (me.role !== 'super') {
    where.push("(action NOT IN ('login', 'logout') OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = audit_log.user_id AND u.role = 'super'))");
  }
  if (sp.get('user')) { params.push(int(sp.get('user'), { min: 1 })); where.push(`user_id=$${params.length}`); }
  if (sp.get('action')) { params.push(sp.get('action').slice(0, 30)); where.push(`action LIKE $${params.length} || '%'`); }
  if (sp.get('before')) { params.push(int(sp.get('before'), { min: 1 })); where.push(`id < $${params.length}`); }
  const rows = await query(
    `SELECT id, user_id, user_name, action, entity, entity_id, summary, created_at FROM audit_log
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 100`, params);
  return json(rows);
}, { role: 'admin' });
