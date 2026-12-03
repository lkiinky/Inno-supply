import { query } from '@/lib/db';
import { adminRoute, json, int, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { nextCertNo, defaultProcessDate, describeLines } from '@/lib/certs';
import { getCertSigner } from '@/lib/settings';

export const dynamic = 'force-dynamic';

// ข้อมูลตั้งต้นของใบ Cer ใหม่ ?sale=ID (จากใบกำกับ) หรือ ?customer=ID
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  const today = todayISO();
  const out = {
    cert_no: await nextCertNo(today.slice(0, 4)),
    cert_date: today,
    process_date: defaultProcessDate(today),
    shipper_name: '', shipper_address: '', description: '',
    sale: null, customer: null,
  };
  // ผู้ลงนาม (แสดงในตัวอย่าง + เตือนถ้ายังไม่ได้ตั้ง) — ตอนบันทึกเซิร์ฟเวอร์อ่านใหม่เอง
  const signer = await getCertSigner();
  out.signer_name = signer.name;
  out.signature = signer.signature;
  let customerId = sp.get('customer') ? int(sp.get('customer'), { min: 1 }) : null;
  if (sp.get('sale')) {
    const id = int(sp.get('sale'), { min: 1 });
    const [s] = await query('SELECT id, doc_no, doc_type, status, customer_id, cust_name FROM sales WHERE id=$1', [id]);
    if (!s || s.doc_type !== 'invoice') throw new HttpError(404, 'ไม่พบใบกำกับ');
    const lines = await query(
      `SELECT si.name, si.qty, i.name_en FROM sale_items si LEFT JOIN items i ON i.id = si.item_id
        WHERE si.sale_id=$1 ORDER BY si.id`, [id]);
    out.sale = { id: s.id, doc_no: s.doc_no, cust_name: s.cust_name, status: s.status };
    out.description = describeLines(lines);
    customerId = s.customer_id || customerId;
  }
  if (customerId) {
    const [c] = await query('SELECT id, name, name_en, address_en FROM customers WHERE id=$1', [customerId]);
    if (c) {
      out.customer = { id: c.id, name: c.name };
      out.shipper_name = c.name_en || '';
      out.shipper_address = c.address_en || '';
    }
  }
  return json(out);
});
