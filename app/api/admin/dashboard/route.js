import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async () => {
  const ym = todayISO().slice(0, 7);
  // ยิงพร้อมกันทั้งหมด ไม่รอทีละคำสั่ง
  const [[month], [stock], low, recent, [leads]] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM(total),0) AS total
         FROM sales WHERE doc_type='invoice' AND status='active'
           AND doc_date >= $1::date AND doc_date < ($1::date + interval '1 month')`, [ym + '-01']),
    query(
      `SELECT COUNT(*)::int AS items, COALESCE(SUM(qty),0)::int AS units,
              COUNT(*) FILTER (WHERE qty <= min_qty)::int AS low
         FROM items WHERE active AND track_stock`),
    query('SELECT id, name, qty, min_qty, unit FROM items WHERE active AND track_stock AND qty <= min_qty ORDER BY qty LIMIT 10'),
    query(`SELECT id, doc_no, doc_type, doc_date, cust_name, total, status, salesperson FROM sales ORDER BY id DESC LIMIT 8`),
    query(`SELECT COUNT(*) FILTER (WHERE status='new')::int AS new, COUNT(*) FILTER (WHERE status IN ('new','contacted'))::int AS open FROM leads`),
  ]);
  return json({ month: { ym, ...month }, stock, low, recent, leads });
});
