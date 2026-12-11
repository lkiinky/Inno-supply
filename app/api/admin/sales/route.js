import { query } from '@/lib/db';
import { adminRoute, json, readBody, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { createSale } from '@/lib/sales';
import { PAID_SQL } from '@/lib/receipts';

export const dynamic = 'force-dynamic';

const monthRange = (ym) => {
  if (!/^\d{4}-\d{2}$/.test(ym || '')) throw new HttpError(400, 'เดือนไม่ถูกต้อง');
  const [y, m] = ym.split('-').map(Number);
  const end = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return [`${ym}-01`, end];
};

// รายการเอกสารของเดือน ?month=YYYY-MM&type=quote|invoice
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  const ym = sp.get('month') || todayISO().slice(0, 7);
  const [from, to] = monthRange(ym);
  const type = sp.get('type') === 'quote' ? 'quote' : 'invoice';
  // ใบเสนอราคาที่ยังค้างส่ง (เปิด PO แล้วส่งไม่ครบ) จากเดือนก่อน ยกมาโชว์รวมเฉพาะตอนดู "เดือนปัจจุบัน" — งานค้างจะได้ไม่หาย แต่ย้อนดูเดือนเก่าจะเห็นเฉพาะใบของเดือนนั้นจริง ๆ
  const carriedCond = (type === 'quote' && ym === todayISO().slice(0, 7))
    ? `OR (s.status='active' AND s.doc_date < $1
           AND (s.po_no IS NOT NULL OR (SELECT SUM(order_qty) FROM sale_items WHERE sale_id=s.id) IS NOT NULL)
           AND COALESCE((SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id=si.sale_id WHERE i.ref_id=s.id AND i.status='active'),0)
               < COALESCE((SELECT SUM(order_qty) FROM sale_items WHERE sale_id=s.id), 1e18))`
    : '';
  const rows = await query(
    `SELECT s.id, s.doc_no, s.doc_type, s.doc_date, s.cust_name, s.cust_tax_id, s.salesperson, s.created_by, s.created_by_name, s.subtotal, s.vat, s.total, s.status, s.unit_only,
            (s.doc_date < $1) AS carried,
            (SELECT COUNT(*)::int FROM sales i WHERE i.ref_id = s.id AND i.status='active') AS invoice_count,
            ${PAID_SQL('s')} AS paid,
            (SELECT doc_no FROM sales i WHERE i.ref_id = s.id AND i.status='active' ORDER BY id DESC LIMIT 1) AS converted_to,
            (SELECT SUM(order_qty) FROM sale_items WHERE sale_id = s.id) AS ordered,
            (SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id = si.sale_id WHERE i.ref_id = s.id AND i.status='active' AND i.doc_date <= (now() AT TIME ZONE 'Asia/Bangkok')::date) AS shipped,
            (SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id = si.sale_id WHERE i.ref_id = s.id AND i.status='active' AND i.doc_date > (now() AT TIME ZONE 'Asia/Bangkok')::date) AS pending,
            (SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END FROM sale_items WHERE sale_id = s.id) AS unit
       FROM sales s WHERE s.doc_type=$3 AND ((s.doc_date >= $1 AND s.doc_date < $2) ${carriedCond})
       ORDER BY (s.doc_date >= $1) ASC, s.doc_date DESC, s.id DESC`,
    [from, to, type]);
  return json(rows);
});

export const POST = adminRoute(async (req, ctx, user) => json(await createSale(await readBody(req), { user }), 201));
