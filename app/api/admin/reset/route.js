import { tx } from '@/lib/db';
import { adminRoute, json, readBody, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const CONFIRM_TEXT = 'ล้างข้อมูลทดสอบ';

// ล้างข้อมูลทดสอบก่อนเริ่มใช้จริง: ลบเอกสารขาย ใบเสร็จ ใบ Cer คำขอราคา ประวัติสต็อก ประวัติการใช้งาน และเริ่มเลขที่เอกสารใหม่ที่ 001
// เก็บไว้: ลูกค้า รายการสินค้า ผู้ใช้ (เลือกได้ว่าจะตั้งยอดคงเหลือเป็น 0 ไหม)
export const POST = adminRoute(async (req, ctx, user) => {
  const b = await readBody(req);
  if (b.confirm !== CONFIRM_TEXT) throw new HttpError(400, `พิมพ์ “${CONFIRM_TEXT}” เพื่อยืนยัน`);
  const counts = await tx(async (q) => {
    const [{ n: docs }] = await q('SELECT COUNT(*)::int AS n FROM sales');
    // ล้างตารางเอกสารทั้งหมด + รีเซ็ตเลข id ภายในกลับไปเริ่มที่ 1 (RESTART IDENTITY)
    // ทุกตารางที่อ้างอิง sales/receipts อยู่ในรายการนี้ครบ จึงไม่ต้องใช้ CASCADE
    // เก็บไว้: ลูกค้า สินค้า ผู้ใช้ · ประวัติ (audit_log) เริ่มนับใหม่ตั้งแต่บรรทัด "ล้างข้อมูลทดสอบ"
    await q('TRUNCATE leads, stock_moves, certificates, receipt_items, receipts, billings, sale_items, sales, doc_seq, audit_log RESTART IDENTITY');
    if (b.zeroStock) await q('UPDATE items SET qty = 0');
    return { docs };
  });
  await logAction(user, 'reset', { summary: `ล้างข้อมูลทดสอบ: เอกสาร ${counts.docs} ใบ (เก็บลูกค้าไว้)${b.zeroStock ? ' + ตั้งสต็อกเป็น 0' : ''}` });
  return json({ ok: true, ...counts, zeroStock: !!b.zeroStock });
}, { role: 'super' }); // ล้างข้อมูล = ทำลายถาวร → เฉพาะ Super Admin
