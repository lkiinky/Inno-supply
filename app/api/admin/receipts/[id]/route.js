import { BILL_REF_SQL } from '@/lib/receipts';
import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const receiptId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'เลขใบเสร็จ' });

export const GET = adminRoute(async (req, ctx) => {
  const id = await receiptId(ctx);
  const [r] = await query(`SELECT r.*, ${BILL_REF_SQL} AS resolved_bill FROM receipts r WHERE r.id=$1`, [id]);
  if (!r) throw new HttpError(404, 'ไม่พบใบเสร็จ');
  const items = await query(
    `SELECT ri.id, ri.sale_id, ri.amount, s.doc_no, s.doc_date, s.total, s.vat_rate, s.subtotal, s.discount, s.payment_term,
            (SELECT code FROM customers WHERE id=s.customer_id) AS code,
            (SELECT json_agg(p ORDER BY p.id) FROM (
               SELECT si.*, i.sku FROM sale_items si LEFT JOIN items i ON i.id=si.item_id
               WHERE si.sale_id=s.id
            ) p) AS products,
            q.id AS quote_id, q.doc_no AS quote_doc_no, q.po_no AS po_no
       FROM receipt_items ri JOIN sales s ON s.id = ri.sale_id
       LEFT JOIN sales q ON q.id = s.ref_id
      WHERE ri.receipt_id=$1 ORDER BY s.doc_date, s.id`, [id]);
  const [nav] = await query(
    `SELECT
       (SELECT id FROM receipts WHERE (doc_date, id) < ($2, $1) ORDER BY doc_date DESC, id DESC LIMIT 1) AS older,
       (SELECT id FROM receipts WHERE (doc_date, id) > ($2, $1) ORDER BY doc_date ASC, id ASC LIMIT 1) AS newer`,
    [id, r.doc_date]);
  return json({ ...r, billing_no:r.resolved_bill, items, nav });
});

// ยกเลิกใบเสร็จ { action:'void', reason } — เลขที่ยังอยู่ ยอดค้างของใบกำกับกลับมา
export const POST = adminRoute(async (req, ctx, user) => {
  const id = await receiptId(ctx);
  const b = await readBody(req);
  if (b.action !== 'void') throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  const reason = str(b.reason, 200);
  if (!reason) throw new HttpError(400, 'กรุณาใส่เหตุผลที่ยกเลิก');
  const r = await tx(async (q) => {
    const [cur] = await q('SELECT doc_no, cust_name, status FROM receipts WHERE id=$1 FOR UPDATE', [id]);
    if (!cur) throw new HttpError(404, 'ไม่พบใบเสร็จ');
    if (cur.status === 'void') throw new HttpError(409, 'ใบเสร็จนี้ถูกยกเลิกไปแล้ว');
    await q(`UPDATE receipts SET status='void', void_reason=$2 WHERE id=$1`, [id, reason]);
    return cur;
  });
  await logAction(user, 'receipt_void', { entity: 'receipt', id, summary: `ยกเลิกใบเสร็จ ${r.doc_no} · ${r.cust_name} · เหตุผล: ${reason}` });
  return json({ ok: true });
});
