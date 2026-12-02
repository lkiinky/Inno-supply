import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError, logAction } from '@/lib/auth';
import { DOC_TYPES } from '@/lib/docs';
import { createSale } from '@/lib/sales';
import { PAID_SQL } from '@/lib/receipts';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

const saleId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'เลขรายการ' });

export const GET = adminRoute(async (req, ctx) => {
  const id = await saleId(ctx);
  const [sale] = await query(`SELECT s.*, ${PAID_SQL('s')} AS paid FROM sales s WHERE s.id=$1`, [id]);
  if (!sale) throw new HttpError(404, 'ไม่พบเอกสาร');
  const lines = await query('SELECT * FROM sale_items WHERE sale_id=$1 ORDER BY id', [id]);
  const [cust] = sale.customer_id ? await query('SELECT phone, email, contact FROM customers WHERE id=$1', [sale.customer_id]) : [];
  const ref = sale.ref_id ? (await query('SELECT id, doc_no FROM sales WHERE id=$1', [sale.ref_id]))[0] : null;
  // ใบกำกับทั้งหมดที่ออกจากใบเสนอราคานี้ (สั่งซ้ำได้หลายครั้งในราคาเดิม)
  const invoices = await query(
    `SELECT id, doc_no, doc_date, total FROM sales WHERE ref_id=$1 AND status='active' ORDER BY id`, [id]);
  // ใบเสร็จที่รับชำระใบนี้
  const receipts = sale.doc_type === 'invoice' ? await query(
    `SELECT r.id, r.doc_no, r.doc_date, r.status, ri.amount FROM receipt_items ri JOIN receipts r ON r.id = ri.receipt_id
      WHERE ri.sale_id=$1 ORDER BY r.doc_date, r.id`, [id]) : [];
  // ใบ Cer (ISPM 15) ที่ออกคู่กับใบกำกับนี้
  const certs = sale.doc_type === 'invoice' ? await query(`SELECT id, cert_no, status FROM certificates WHERE sale_id=$1 ORDER BY id`, [id]) : [];
  return json({ ...sale, certs, lines, cust_phone: cust?.phone || null, cust_email: cust?.email || null, cust_contact: cust?.contact || null, ref, invoices, converted: invoices[0] || null, receipts });
});

// แก้ไขใบเสนอราคา (เลขที่เดิม) — ราคาไม้ไม่คงที่ แก้ราคาได้จนกว่าจะออกใบกำกับ
export const PUT = adminRoute(async (req, ctx, user) => json(await createSale(await readBody(req), { editId: await saleId(ctx), user })));

// action: 'void' = ยกเลิก (เลขที่ยังอยู่ คืนสต็อกถ้าเป็นใบกำกับ)
//         'convert' = ออกใบกำกับภาษีจากใบเสนอราคาด้วยจำนวนเดิม (ใบเสนอราคาแบบราคาต่อหน่วยต้องใส่จำนวนจริงผ่านฟอร์มแทน)
export const POST = adminRoute(async (req, ctx, user) => {
  const id = await saleId(ctx);
  const b = await readBody(req);

  if (b.action === 'convert') {
    const [s] = await query('SELECT * FROM sales WHERE id=$1', [id]);
    if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
    if (s.doc_type !== 'quote') throw new HttpError(400, 'แปลงได้เฉพาะใบเสนอราคา');
    if (s.status !== 'active') throw new HttpError(409, 'ใบเสนอราคานี้ถูกยกเลิกแล้ว');
    if (s.unit_only) throw new HttpError(400, 'ใบเสนอราคาแบบราคาต่อหน่วย — กรุณาใส่จำนวนที่ลูกค้าสั่งในฟอร์มออกใบกำกับ');
    const lines = await query('SELECT * FROM sale_items WHERE sale_id=$1 ORDER BY id', [id]);
    const inv = await createSale({
      type: 'invoice', doc_date: todayISO(), vat: Number(s.vat_rate) > 0,
      customer: { id: s.customer_id, name: s.cust_name, tax_id: s.cust_tax_id, branch: s.cust_branch, address: s.cust_address },
      attention: s.attention, subject: s.subject, payment_term: s.payment_term, delivery: s.delivery,
      price_valid: s.price_valid, note: s.note,
      reference: [s.doc_no, s.reference].filter(Boolean).join(' / '),
      lines: lines.map((l) => ({ item_id: l.item_id, name: l.name, qty: l.qty, unit: l.unit, unit_price: l.unit_price, discount_pct: l.discount_pct })),
    }, { refId: id, user });
    return json(inv, 201);
  }

  if (b.action !== 'void') throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  const reason = str(b.reason, 200);
  if (!reason) throw new HttpError(400, 'กรุณาใส่เหตุผลที่ยกเลิก');
  const voided = await tx(async (q) => {
    const [s] = await q('SELECT status, doc_type, doc_no, cust_name FROM sales WHERE id=$1 FOR UPDATE', [id]);
    if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
    if (s.status === 'void') throw new HttpError(409, 'เอกสารนี้ถูกยกเลิกไปแล้ว');
    if (s.doc_type === 'invoice') {
      const [rc] = await q(`SELECT r.doc_no FROM receipt_items ri JOIN receipts r ON r.id = ri.receipt_id WHERE ri.sale_id=$1 AND r.status='active' LIMIT 1`, [id]);
      if (rc) throw new HttpError(409, `รับชำระแล้วในใบเสร็จ ${rc.doc_no} — ยกเลิกใบเสร็จก่อน`);
    }
    if (s.doc_type === 'quote') {
      const [inv] = await q(`SELECT doc_no FROM sales WHERE ref_id=$1 AND status='active' LIMIT 1`, [id]);
      if (inv) throw new HttpError(409, `ออกใบกำกับ ${inv.doc_no} จากใบเสนอราคานี้แล้ว — ยกเลิกใบกำกับก่อน`);
    }
    if (s.doc_type === 'invoice') {
      // คืนเฉพาะที่ถูกตัดจริงตอนขาย (สินค้าผลิตตามสั่งไม่ได้ตัด จึงไม่ต้องคืน)
      const moves = await q(`SELECT item_id, -change AS qty FROM stock_moves WHERE sale_id=$1 AND reason='sale'`, [id]);
      for (const l of moves) {
        await q('UPDATE items SET qty = qty + $2 WHERE id=$1', [l.item_id, l.qty]);
        await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id, note) VALUES ($1,$2,'void',$3,$4)`,
          [l.item_id, l.qty, id, reason]);
      }
    }
    await q(`UPDATE sales SET status='void', void_reason=$2 WHERE id=$1`, [id, reason]);
    return s;
  });
  await logAction(user, 'doc_void', {
    entity: 'sale', id,
    summary: `ยกเลิก${DOC_TYPES[voided.doc_type]?.label || 'เอกสาร'} ${voided.doc_no} · ${voided.cust_name} · เหตุผล: ${reason}`,
  });
  return json({ ok: true });
});
