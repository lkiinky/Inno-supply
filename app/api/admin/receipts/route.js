import { query } from '@/lib/db';
import { adminRoute, json, readBody, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { createReceipt } from '@/lib/receipts';

export const dynamic = 'force-dynamic';

const monthRange = (ym) => {
  if (!/^\d{4}-\d{2}$/.test(ym || '')) throw new HttpError(400, 'เดือนไม่ถูกต้อง');
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`];
};

// ใบเสร็จของเดือน ?month=YYYY-MM
export const GET = adminRoute(async (req) => {
  const [from, to] = monthRange(new URL(req.url).searchParams.get('month') || todayISO().slice(0, 7));
  return json(await query(
    `SELECT r.id, r.doc_no, r.doc_date, r.cust_name, r.method, r.amount, r.wht, r.received, r.status, r.created_by_name,
            (SELECT string_agg(s.doc_no, ', ' ORDER BY s.doc_no) FROM receipt_items ri JOIN sales s ON s.id = ri.sale_id WHERE ri.receipt_id = r.id) AS invoices
       FROM receipts r WHERE r.doc_date >= $1 AND r.doc_date < $2 ORDER BY r.doc_date DESC, r.id DESC`, [from, to]));
});

// ออกใบเสร็จ { doc_date, lines:[{sale_id, amount}], method, bank, cheque_no, cheque_date, wht_pct, note }
export const POST = adminRoute(async (req, ctx, user) => json(await createReceipt(await readBody(req), user), 201));
