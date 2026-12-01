import { tx } from '@/lib/db';
import { adminRoute, json, readBody, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const CONFIRM_TEXT = 'ล้างข้อมูลทดสอบ';

// ล้างข้อมูลทดสอบก่อนเริ่มใช้จริง: ลบเอกสารขาย ใบเสร็จ ลูกค้า ประวัติสต็อก และเริ่มเลขที่เอกสารใหม่ที่ 001
// เก็บไว้: รายการสินค้า พนักงานขาย (เลือกได้ว่าจะตั้งยอดคงเหลือเป็น 0 ไหม)
export const POST = adminRoute(async (req, ctx, user) => {
  const b = await readBody(req);
  if (b.confirm !== CONFIRM_TEXT) throw new HttpError(400, `พิมพ์ “${CONFIRM_TEXT}” เพื่อยืนยัน`);
  const counts = await tx(async (q) => {
    const [{ n: docs }] = await q('SELECT COUNT(*)::int AS n FROM sales');
    await q('DELETE FROM leads');
    await q('DELETE FROM stock_moves');
    await q('DELETE FROM receipt_items');
    await q('DELETE FROM receipts');
    await q('DELETE FROM sale_items');
    await q('DELETE FROM sales');
    const [{ n: customers }] = await q('SELECT COUNT(*)::int AS n FROM customers');
    await q('DELETE FROM customers');
    await q('DELETE FROM doc_seq');
    if (b.zeroStock) await q('UPDATE items SET qty = 0');
    return { docs, customers };
  });
  await logAction(user, 'reset', { summary: `ล้างข้อมูลทดสอบ: เอกสาร ${counts.docs} ใบ ลูกค้า ${counts.customers} ราย${b.zeroStock ? ' + ตั้งสต็อกเป็น 0' : ''}` });
  return json({ ok: true, ...counts, zeroStock: !!b.zeroStock });
}, { role: 'admin' });
