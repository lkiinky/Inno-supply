import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { dueDate } from '@/lib/docs';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async () => {
  const today = todayISO();
  const [[counts], unpaid] = await Promise.all([
    query(`SELECT (SELECT COUNT(*)::int FROM leads WHERE status='new') AS leads,
                  (SELECT COUNT(*)::int FROM items WHERE active AND track_stock AND qty <= min_qty) AS low`),
    query(`SELECT s.id, s.doc_no, s.doc_date, s.cust_name, s.payment_term,
                  s.total - COALESCE(p.paid,0) AS balance
             FROM sales s LEFT JOIN (
               SELECT ri.sale_id, SUM(ri.amount) AS paid FROM receipt_items ri
                 JOIN receipts r ON r.id=ri.receipt_id AND r.status='active' GROUP BY ri.sale_id
             ) p ON p.sale_id=s.id
            WHERE s.doc_type='invoice' AND s.status='active' AND s.doc_date <= $1
              AND s.payment_term IS NOT NULL AND s.total > COALESCE(p.paid,0)`, [today]),
  ]);
  const due = unpaid.map((r) => ({ ...r, due: dueDate(r.doc_date, r.payment_term) }))
    .filter((r) => r.due && r.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id);
  return json({ ...counts, today, due });
});
