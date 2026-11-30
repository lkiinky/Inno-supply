import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายชื่อลูกค้าเดิม (ใช้เติมข้อมูลอัตโนมัติตอนออกใบกำกับ) + ชื่อพนักงานขายที่เคยใช้
export const GET = adminRoute(async () => {
  const customers = await query(
    'SELECT id, name, tax_id, branch, address, phone, email FROM customers ORDER BY name LIMIT 1000');
  const sellers = await query(
    `SELECT DISTINCT salesperson FROM sales WHERE salesperson IS NOT NULL AND salesperson <> '' ORDER BY salesperson`);
  return json({ customers, salespeople: sellers.map((r) => r.salesperson) });
});
