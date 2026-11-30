import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const custId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'รหัสลูกค้า' });

// ข้อมูลลูกค้า + เอกสารล่าสุด 20 ใบ
export const GET = adminRoute(async (req, ctx) => {
  const id = await custId(ctx);
  const [c] = await query('SELECT * FROM customers WHERE id=$1', [id]);
  if (!c) throw new HttpError(404, 'ไม่พบลูกค้า');
  const docs = await query(
    `SELECT id, doc_no, doc_type, doc_date, total, status FROM sales WHERE customer_id=$1 ORDER BY doc_date DESC, id DESC LIMIT 20`, [id]);
  return json({ ...c, docs });
});

// แก้ข้อมูลลูกค้า (มีผลกับเอกสารที่ออกหลังจากนี้ เอกสารเดิมไม่เปลี่ยน)
export const PATCH = adminRoute(async (req, ctx) => {
  const id = await custId(ctx);
  const b = await readBody(req);
  const name = str(b.name, 200);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อลูกค้า');
  const taxId = str(b.tax_id, 20).replace(/\D/g, '');
  if (taxId && taxId.length !== 13) throw new HttpError(400, 'เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
  if (taxId) {
    const [dup] = await query('SELECT name FROM customers WHERE tax_id=$1 AND id<>$2', [taxId, id]);
    if (dup) throw new HttpError(409, `เลขภาษีนี้เป็นของ “${dup.name}” อยู่แล้ว`);
  }
  const email = str(b.email, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'อีเมลไม่ถูกต้อง');
  const [c] = await query(
    'UPDATE customers SET name=$2, tax_id=$3, branch=$4, address=$5, phone=$6, email=$7 WHERE id=$1 RETURNING *',
    [id, name, taxId || null, str(b.branch, 50) || (taxId ? 'สำนักงานใหญ่' : null), str(b.address, 400) || null,
      str(b.phone, 30) || null, email || null]);
  if (!c) throw new HttpError(404, 'ไม่พบลูกค้า');
  return json(c);
});
