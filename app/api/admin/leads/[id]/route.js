import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const STATUSES = ['new', 'contacted', 'quoted', 'closed'];
const LEAD_LABEL = { new: 'ใหม่', contacted: 'ติดต่อแล้ว', quoted: 'ส่งใบเสนอราคาแล้ว', closed: 'ปิดแล้ว' };

export const GET = adminRoute(async (req, ctx) => {
  const [l] = await query('SELECT * FROM leads WHERE id=$1', [int((await ctx.params).id, { min: 1 })]);
  if (!l) throw new HttpError(404, 'ไม่พบคำขอ');
  return json(l);
});

// เปลี่ยนสถานะ / บันทึกโน้ต / ผูกกับใบเสนอราคาที่ออก
export const PATCH = adminRoute(async (req, ctx, user) => {
  const id = int((await ctx.params).id, { min: 1 });
  const b = await readBody(req);
  if (b.status && !STATUSES.includes(b.status)) throw new HttpError(400, 'สถานะไม่ถูกต้อง');
  const [l] = await query(
    `UPDATE leads SET status=COALESCE($2,status), note=COALESCE($3,note), sale_id=COALESCE($4,sale_id) WHERE id=$1 RETURNING *`,
    [id, b.status || null, b.note == null ? null : str(b.note, 500), b.sale_id ? int(b.sale_id, { min: 1 }) : null]);
  if (!l) throw new HttpError(404, 'ไม่พบคำขอ');
  if (b.status) await logAction(user, 'lead_update', { entity: 'lead', id, summary: `คำขอราคา #${id} → ${LEAD_LABEL[b.status]}` });
  return json(l);
});
