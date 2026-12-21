import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, HttpError, logAction } from '@/lib/auth';

import { docNo } from '@/lib/docs';
import { BILL_REF_SQL, PAID_SQL, receiptKey } from '@/lib/receipts';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async req => {
  const month = new URL(req.url).searchParams.get('month');
  if (month === 'all') return json(await query(`WITH refs AS MATERIALIZED (
    SELECT r.id,r.doc_no,${BILL_REF_SQL} AS ref FROM receipts r WHERE r.status='active'
  ) SELECT b.*, (SELECT json_agg(json_build_object('id',refs.id,'doc_no',refs.doc_no))
    FROM refs WHERE refs.ref=b.doc_no) AS receipts FROM billings b ORDER BY b.id DESC`));
  if (!/^\d{4}-(0[1-9]|1[012])$/.test(month)) throw new HttpError(400,'เดือนไม่ถูกต้อง');
  return json(await query("SELECT * FROM billings WHERE doc_date >= $1::date AND doc_date < $1::date + interval '1 month' ORDER BY id DESC",[month+'-01']));
});

export const POST = adminRoute(async (req, ctx, user) => {
  const { ids, date } = await readBody(req);
  if (!Array.isArray(ids) || !ids.length || ids.length > 20 || !ids.every(Number.isInteger)
      || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)
    throw new HttpError(400,'ตรวจสอบวันที่และเลือกไม่เกิน 20 ใบ');
  const bill = await tx(async q => {
    await q('SELECT id FROM sales WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE',[ids]);
    const rows = await q(`SELECT s.id sale_id, s.doc_no, s.doc_date, s.customer_id, s.cust_name,
        s.cust_tax_id, s.cust_address, s.cust_branch, c.phone, c.code, s.payment_term, s.vat_rate,
        s.total - ${PAID_SQL()} amount FROM sales s LEFT JOIN customers c ON c.id=s.customer_id
        WHERE s.id=ANY($1::int[]) AND s.doc_type='invoice' AND s.status='active' AND s.doc_date <= $2
        ORDER BY s.doc_date,s.id`,[ids,date]);
    const first = rows[0];
    if (rows.length !== ids.length || rows.some(r => r.amount <= 0 || r.customer_id !== first.customer_id ||
        (!r.customer_id && (r.cust_name !== first.cust_name || r.cust_tax_id !== first.cust_tax_id || r.cust_branch !== first.cust_branch))))
      throw new HttpError(409,'ตรวจสอบลูกค้า วันที่ใบกำกับ และยอดค้างชำระ');
    // Sales rows are locked above, so concurrent retries see the first committed bill.
    const [existing] = await q(`SELECT * FROM billings WHERE doc_date=$1
      AND snapshot->'items' = $2::jsonb ORDER BY id DESC LIMIT 1`,[date,JSON.stringify(rows)]);
    if (existing) return {...existing, reused:true};
    const key = 'BL'+receiptKey(date).slice(2);
    const [{last}] = await q('INSERT INTO doc_seq(key,last) VALUES($1,1) ON CONFLICT(key) DO UPDATE SET last=doc_seq.last+1 RETURNING last',[key]);
    const snapshot = { ...first, items: rows, amount: rows.reduce((n,r)=>n+Math.round(r.amount*100),0)/100 };
    const [saved] = await q('INSERT INTO billings(doc_no,doc_date,snapshot,created_by_name) VALUES($1,$2,$3,$4) RETURNING *',
      [docNo(key,last),date,JSON.stringify(snapshot),user.name]);
    return saved;
  });
  if (bill.reused) return json(bill);
  await logAction(user,'billing_create',{entity:'billing',id:bill.id,summary:'ใบวางบิล '+bill.doc_no});
  return json(bill,201);
});
