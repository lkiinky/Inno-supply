import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// คำขอใบเสนอราคา ?status=new|contacted|quoted|closed|all  (&count=1 = นับเฉพาะใหม่)
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  if (sp.get('count')) {
    const [{ n }] = await query(`SELECT COUNT(*)::int AS n FROM leads WHERE status='new'`);
    return json({ new: n });
  }
  const status = sp.get('status') || 'open';
  const where = status === 'all' ? '' : status === 'open' ? `WHERE l.status IN ('new','contacted')` : 'WHERE l.status=$1';
  const rows = await query(
    `SELECT l.id, l.name, l.company, l.phone, l.email, l.product, l.detail, l.status, l.note, l.created_at, l.sale_id, s.doc_no
       FROM leads l LEFT JOIN sales s ON s.id = l.sale_id ${where} ORDER BY l.created_at DESC LIMIT 300`,
    where.includes('$1') ? [status] : []);
  return json(rows);
});
