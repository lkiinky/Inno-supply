import { query } from '@/lib/db';
import { adminRoute, json, readBody, int, HttpError, logAction } from '@/lib/auth';
import { cleanCustomer } from '@/lib/customers';

export const dynamic = 'force-dynamic';

const custId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'รหัสลูกค้า' });

// ข้อมูลลูกค้า + เอกสารล่าสุด 20 ใบ
export const GET = adminRoute(async (req, ctx) => {
  const id = await custId(ctx);
  const [c] = await query('SELECT * FROM customers WHERE id=$1', [id]);
  if (!c) throw new HttpError(404, 'ไม่พบลูกค้า');
  const page = new URL(req.url).searchParams.get('history');
  if (page !== null) {
    const offset = (int(page, { min: 1, max: 1000000, name: 'หน้า' }) - 1) * 20;
    const rows = await query(
      `SELECT id, doc_no, doc_type, doc_date, total, status, unit_only FROM sales WHERE customer_id=$1
       UNION ALL
       SELECT id, doc_no, 'receipt', doc_date, amount, status, false FROM receipts WHERE customer_id=$1
       ORDER BY doc_date DESC, doc_type, id DESC LIMIT 21 OFFSET $2`, [id, offset]);
    return json({ docs: rows.slice(0, 20), more: rows.length > 20 });
  }
  const docs = await query(
    `SELECT id, doc_no, doc_type, doc_date, total, status FROM sales WHERE customer_id=$1 ORDER BY doc_date DESC, id DESC LIMIT 20`, [id]);
  return json({ ...c, docs });
});

// แก้ข้อมูลลูกค้า (มีผลกับเอกสารที่ออกหลังจากนี้ เอกสารเดิมไม่เปลี่ยน)
export const PATCH = adminRoute(async (req, ctx, user) => {
  const id = await custId(ctx);
  const v = await cleanCustomer(await readBody(req), id);
  const [c] = await query(
    `UPDATE customers SET name=$2, tax_id=$3, branch=$4, address=$5, phone=$6, email=$7, payment_term=$8, contact=$9, salesperson=$10, name_en=$11, address_en=$12, code=$13
      WHERE id=$1 RETURNING *`, [id, ...v]);
  if (!c) throw new HttpError(404, 'ไม่พบลูกค้า');
  await logAction(user, 'customer_update', { entity: 'customer', id, summary: `แก้ข้อมูลลูกค้า ${c.name}` });
  return json(c);
});

// ลบลูกค้า — ได้เฉพาะลูกค้าที่ยังไม่มีเอกสาร/ใบ Cer ผูก (กันลบลูกค้าจริงที่มีประวัติ ตามหลักบัญชี)
export const DELETE = adminRoute(async (req, ctx, user) => {
  const id = await custId(ctx);
  const [c] = await query('SELECT id, name FROM customers WHERE id=$1', [id]);
  if (!c) throw new HttpError(404, 'ไม่พบลูกค้า');
  const [{ n: docs }] = await query('SELECT COUNT(*)::int AS n FROM sales WHERE customer_id=$1', [id]);
  const [{ n: certs }] = await query('SELECT COUNT(*)::int AS n FROM certificates WHERE customer_id=$1', [id]);
  if (docs > 0 || certs > 0) {
    throw new HttpError(409, `ลบไม่ได้ — ลูกค้านี้มีเอกสารผูกอยู่ ${docs + certs} ใบ (ตามหลักบัญชีห้ามลบ) · ถ้าต้องการซ่อน ให้ยกเลิกเอกสารแทน`);
  }
  await query('DELETE FROM customers WHERE id=$1', [id]);
  await logAction(user, 'customer_delete', { entity: 'customer', id, summary: `ลบลูกค้า ${c.name}` });
  return json({ ok: true, name: c.name });
});
