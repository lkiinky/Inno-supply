import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const saleId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'เลขรายการ' });

export const GET = adminRoute(async (req, ctx) => {
  const id = await saleId(ctx);
  const [sale] = await query('SELECT * FROM sales WHERE id=$1', [id]);
  if (!sale) throw new HttpError(404, 'ไม่พบรายการขาย');
  const lines = await query('SELECT * FROM sale_items WHERE sale_id=$1 ORDER BY id', [id]);
  return json({ ...sale, lines });
});

// ยกเลิกใบกำกับ: เลขที่เอกสารยังอยู่ (ห้ามลบตามหลักบัญชี) และคืนสต็อก
export const POST = adminRoute(async (req, ctx) => {
  const id = await saleId(ctx);
  const b = await readBody(req);
  if (b.action !== 'void') throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  const reason = str(b.reason, 200);
  if (!reason) throw new HttpError(400, 'กรุณาใส่เหตุผลที่ยกเลิก');
  await tx(async (q) => {
    const [s] = await q('SELECT status FROM sales WHERE id=$1 FOR UPDATE', [id]);
    if (!s) throw new HttpError(404, 'ไม่พบรายการขาย');
    if (s.status === 'void') throw new HttpError(409, 'รายการนี้ถูกยกเลิกไปแล้ว');
    const lines = await q('SELECT item_id, qty FROM sale_items WHERE sale_id=$1 AND item_id IS NOT NULL', [id]);
    for (const l of lines) {
      await q('UPDATE items SET qty = qty + $2 WHERE id=$1', [l.item_id, l.qty]);
      await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id, note) VALUES ($1,$2,'void',$3,$4)`,
        [l.item_id, l.qty, id, reason]);
    }
    await q(`UPDATE sales SET status='void', void_reason=$2 WHERE id=$1`, [id, reason]);
  });
  return json({ ok: true });
});
