import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async () => {
  const ym = todayISO().slice(0, 7);
  // ยิงพร้อมกันทั้งหมด ไม่รอทีละคำสั่ง
  const [[month], [stock], low, recent, [leads], trend, [due]] = await Promise.all([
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
    query(
      `SELECT to_char(m.start_date,'YYYY-MM') AS ym, COALESCE(SUM(s.total),0) AS total
         FROM generate_series($1::date - interval '5 months', $1::date::timestamp, interval '1 month') AS m(start_date)
         LEFT JOIN sales s ON s.doc_type='invoice' AND s.status='active'
           AND s.doc_date >= m.start_date AND s.doc_date < m.start_date + interval '1 month'
        GROUP BY m.start_date ORDER BY m.start_date`, [ym + '-01']),
    query(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM(s.total - COALESCE(p.paid,0)),0) AS total
         FROM sales s LEFT JOIN (
           SELECT ri.sale_id, SUM(ri.amount) AS paid FROM receipt_items ri
             JOIN receipts r ON r.id=ri.receipt_id AND r.status='active' GROUP BY ri.sale_id
         ) p ON p.sale_id=s.id
        WHERE s.doc_type='invoice' AND s.status='active' AND s.total > COALESCE(p.paid,0)`),
  ]);
  return json({ month: { ym, ...month }, stock, low, recent, leads, trend, due });
});
