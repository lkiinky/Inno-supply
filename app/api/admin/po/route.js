import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายการใบสั่งซื้อ (PO) = ใบเสนอราคาที่เปิด PO แล้ว (มีเลข PO หรือ ตั้งยอดสั่งตาม PO ไว้)
// โชว์ยอดสั่ง / ส่งแล้ว / คงเหลือ ต่อ PO — เชื่อมโยงกับใบเสนอราคาต้นทาง (ไม่แยกระบบ)
export const GET = adminRoute(async () => {
  const rows = await query(
    `SELECT s.id, s.doc_no, s.doc_date, s.cust_name, s.po_no,
            (SELECT COUNT(*)::int FROM sales i WHERE i.ref_id = s.id AND i.status='active') AS invoice_count,
            (SELECT SUM(order_qty) FROM sale_items WHERE sale_id = s.id) AS ordered,
            (SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id = si.sale_id WHERE i.ref_id = s.id AND i.status='active') AS shipped,
            (SELECT MAX(i.doc_date) FROM sales i WHERE i.ref_id = s.id AND i.status='active') AS last_ship,
            (SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END FROM sale_items WHERE sale_id = s.id) AS unit
       FROM sales s
      WHERE s.doc_type='quote' AND s.status='active'
        AND (s.po_no IS NOT NULL OR EXISTS (SELECT 1 FROM sale_items WHERE sale_id = s.id AND order_qty IS NOT NULL))
      ORDER BY s.doc_date DESC, s.id DESC`);
  return json(rows);
});
