import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError, logAction } from '@/lib/auth';
import { updateCert } from '@/lib/certs';

export const dynamic = 'force-dynamic';

const certId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'เลขใบ Cer' });

export const GET = adminRoute(async (req, ctx) => {
  const id = await certId(ctx);
  const [c] = await query(
    `SELECT c.*, s.doc_no AS sale_doc_no,
            q.id AS quote_id, q.doc_no AS quote_doc_no, q.po_no AS po_no,
            cu.name AS customer_name
       FROM certificates c
       LEFT JOIN sales s ON s.id = c.sale_id
       LEFT JOIN sales q ON q.id = s.ref_id
       LEFT JOIN customers cu ON cu.id = c.customer_id
      WHERE c.id=$1`, [id]);
  if (!c) throw new HttpError(404, 'ไม่พบใบ Cer');
  const [nav] = await query(
    `SELECT
       (SELECT id FROM certificates WHERE (cert_date, id) < ($2, $1) ORDER BY cert_date DESC, id DESC LIMIT 1) AS older,
       (SELECT id FROM certificates WHERE (cert_date, id) > ($2, $1) ORDER BY cert_date ASC, id ASC LIMIT 1) AS newer`,
    [id, c.cert_date]);
  return json({ ...c, nav });
});

// แก้ไขใบ Cer (ชื่อ ที่อยู่ รายการ วันที่) — เลขที่เดิม
export const PATCH = adminRoute(async (req, ctx, user) => json(await updateCert(await certId(ctx), await readBody(req), user)));

// ยกเลิก { action:'void', reason }
export const POST = adminRoute(async (req, ctx, user) => {
  const id = await certId(ctx);
  const b = await readBody(req);
  if (b.action !== 'void') throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  const reason = str(b.reason, 200);
  if (!reason) throw new HttpError(400, 'กรุณาใส่เหตุผลที่ยกเลิก');
  const c = await tx(async (q) => {
    const [cur] = await q('SELECT cert_no, shipper_name, status FROM certificates WHERE id=$1 FOR UPDATE', [id]);
    if (!cur) throw new HttpError(404, 'ไม่พบใบ Cer');
    if (cur.status === 'void') throw new HttpError(409, 'ใบ Cer นี้ถูกยกเลิกไปแล้ว');
    await q(`UPDATE certificates SET status='void', void_reason=$2 WHERE id=$1`, [id, reason]);
    return cur;
  });
  await logAction(user, 'cert_void', { entity: 'cert', id, summary: `ยกเลิกใบ Cer ${c.cert_no} · ${c.shipper_name} · เหตุผล: ${reason}` });
  return json({ ok: true });
});
