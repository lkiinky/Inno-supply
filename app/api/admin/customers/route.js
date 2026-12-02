import { query } from '@/lib/db';
import { adminRoute, json, readBody, logAction } from '@/lib/auth';
import { cleanCustomer } from '@/lib/customers';

export const dynamic = 'force-dynamic';

// รายชื่อลูกค้า (ใช้ทั้งหน้าลูกค้าและเลือกลูกค้าตอนออกเอกสาร) + ยอดซื้อ/เอกสารล่าสุด
export const GET = adminRoute(async () => {
  const customers = await query(
    `SELECT c.id, c.name, c.tax_id, c.branch, c.address, c.phone, c.email, c.payment_term, c.contact, c.salesperson,
            COUNT(s.id) FILTER (WHERE s.status='active')::int AS docs,
            COALESCE(SUM(s.total) FILTER (WHERE s.status='active' AND s.doc_type='invoice'),0) AS bought,
            MAX(s.doc_date) AS last_date
       FROM customers c LEFT JOIN sales s ON s.customer_id = c.id
      GROUP BY c.id ORDER BY MAX(s.doc_date) DESC NULLS LAST, c.name LIMIT 2000`);
  return json({ customers });
});

// เพิ่มลูกค้าล่วงหน้า (ไม่ต้องกรอกใหม่ทุกครั้งที่ออกเอกสาร)
export const POST = adminRoute(async (req, ctx, user) => {
  const v = await cleanCustomer(await readBody(req));
  const [c] = await query(
    `INSERT INTO customers (name, tax_id, branch, address, phone, email, payment_term, contact, salesperson, name_en, address_en, code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`, v);
  await logAction(user, 'customer_create', { entity: 'customer', id: c.id, summary: `เพิ่มลูกค้า ${c.name}` });
  return json(c, 201);
});
