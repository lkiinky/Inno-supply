import { query } from '@/lib/db';
import { adminRoute, json, int, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// ประวัติการใช้งาน ?user=ID&action=xxx&before=ID (ทีละ 100 รายการ) — ผู้ดูแลเท่านั้น
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  const where = [];
  const params = [];
  if (sp.get('user')) { params.push(int(sp.get('user'), { min: 1 })); where.push(`user_id=$${params.length}`); }
  if (sp.get('action')) { params.push(sp.get('action').slice(0, 30)); where.push(`action LIKE $${params.length} || '%'`); }
  if (sp.get('before')) { params.push(int(sp.get('before'), { min: 1 })); where.push(`id < $${params.length}`); }
  const rows = await query(
    `SELECT id, user_id, user_name, action, entity, entity_id, summary, created_at FROM audit_log
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 100`, params);
  return json(rows);
}, { role: 'admin' });

// ชั่วคราว: ลบประวัติของผู้ใช้ที่เรียกเอง (ใช้ครั้งเดียวแล้วเอาออก)
export const DELETE = adminRoute(async (req, ctx, user) => {
  const rows = await query('DELETE FROM audit_log WHERE user_id=$1 RETURNING id', [user.id]);
  await logAction(user, 'log_purge', { summary: `ลบประวัติของ ${user.name} ${rows.length} รายการ` });
  return json({ deleted: rows.length });
}, { role: 'admin' });
