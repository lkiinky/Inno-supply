import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายชื่อลูกค้า (ใช้ทั้งหน้าลูกค้าและเติมข้อมูลตอนออกเอกสาร) + ยอดซื้อ/เอกสารล่าสุด
export const GET = adminRoute(async () => {
  const customers = await query(
    `SELECT c.id, c.name, c.tax_id, c.branch, c.address, c.phone, c.email,
            COUNT(s.id) FILTER (WHERE s.status='active')::int AS docs,
            COALESCE(SUM(s.total) FILTER (WHERE s.status='active' AND s.doc_type='invoice'),0) AS bought,
            MAX(s.doc_date) AS last_date
       FROM customers c LEFT JOIN sales s ON s.customer_id = c.id
      GROUP BY c.id ORDER BY MAX(s.doc_date) DESC NULLS LAST, c.name LIMIT 2000`);
  return json({ customers });
});
