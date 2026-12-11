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
            (SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id = si.sale_id WHERE i.ref_id = s.id AND i.status='active' AND i.doc_date <= (now() AT TIME ZONE 'Asia/Bangkok')::date) AS shipped,
            (SELECT SUM(si.qty) FROM sale_items si JOIN sales i ON i.id = si.sale_id WHERE i.ref_id = s.id AND i.status='active' AND i.doc_date > (now() AT TIME ZONE 'Asia/Bangkok')::date) AS pending,
            (SELECT MAX(i.doc_date) FROM sales i WHERE i.ref_id = s.id AND i.status='active') AS last_ship,
            (SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END FROM sale_items WHERE sale_id = s.id) AS unit
       FROM sales s
      WHERE s.doc_type='quote' AND s.status='active'
        AND (s.po_no IS NOT NULL OR EXISTS (SELECT 1 FROM sale_items WHERE sale_id = s.id AND order_qty IS NOT NULL))
      ORDER BY s.doc_date DESC, s.id DESC`);

  // แยกตามงวด: ใบกำกับแต่ละงวดของแต่ละ PO (จำนวน + ลิงก์) — ดึงครั้งเดียวแล้วจับกลุ่มใน JS
  const ids = rows.map((r) => r.id);
  if (ids.length) {
    const invs = await query(
      `SELECT i.ref_id, i.id, i.doc_no, i.doc_date, i.total,
              (SELECT SUM(qty) FROM sale_items WHERE sale_id = i.id) AS qty,
              (SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END FROM sale_items WHERE sale_id = i.id) AS unit
         FROM sales i WHERE i.ref_id = ANY($1) AND i.status='active' ORDER BY i.doc_date, i.id`, [ids]);
    const byRef = {};
    for (const v of invs) (byRef[v.ref_id] ||= []).push(v);
    for (const r of rows) r.installments = byRef[r.id] || [];
  }
  return json(rows);
});
