import { query } from '@/lib/db';
import { adminRoute, json, readBody, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { createCert } from '@/lib/certs';

export const dynamic = 'force-dynamic';

const monthRange = (ym) => {
  if (!/^\d{4}-\d{2}$/.test(ym || '')) throw new HttpError(400, 'เดือนไม่ถูกต้อง');
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`];
};

// ใบ Cer ของเดือน ?month=YYYY-MM
export const GET = adminRoute(async (req) => {
  const [from, to] = monthRange(new URL(req.url).searchParams.get('month') || todayISO().slice(0, 7));
  return json(await query(
    `SELECT c.id, c.cert_no, c.cert_date, c.shipper_name, c.description, c.status, c.created_by_name, s.id AS sale_id, s.doc_no
       FROM certificates c LEFT JOIN sales s ON s.id = c.sale_id
      WHERE c.cert_date >= $1 AND c.cert_date < $2 ORDER BY c.cert_date DESC, c.id DESC`, [from, to]));
});

// ออกใบ Cer { cert_no?, cert_date, process_date, sale_id?, customer_id?, shipper_name, shipper_address, description }
export const POST = adminRoute(async (req, ctx, user) => json(await createCert(await readBody(req), user), 201));
