// ใบเสร็จรับเงิน: รับชำระตามใบกำกับภาษี / ใบส่งของ ที่ออกไปแล้ว (หลายใบในใบเสร็จเดียว ชำระบางส่วนได้)
import { query, tx } from '@/lib/db';
import { str, money, HttpError, logAction } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { docNo } from '@/lib/docs';

// Legacy receipts: infer only a unique match of every invoice and amount.
export const BILL_REF_SQL = `COALESCE(r.billing_no, (
  SELECT min(b.doc_no) FROM billings b
  WHERE b.doc_date <= r.doc_date AND b.snapshot->>'cust_name'=r.cust_name
    AND (b.snapshot->>'amount')::numeric=r.amount
    AND (SELECT jsonb_object_agg(i->>'sale_id',(i->>'amount')::numeric)
         FROM jsonb_array_elements(b.snapshot->'items') i)
      = (SELECT jsonb_object_agg(ri.sale_id,ri.amount) FROM receipt_items ri WHERE ri.receipt_id=r.id)
  HAVING count(*)=1))`;

export const RECEIPT_PREFIX = 'RI';
export const METHODS = { cash: 'เงินสด', transfer: 'โอนเงิน', cheque: 'เช็ค' };
export const WHT_RATES = [0, 1, 2, 3, 5]; // หัก ณ ที่จ่าย (% ของยอดก่อน VAT)
const MAX_LINES = 20;

// RI6912 = ใบเสร็จ ปี 2569 เดือน 12 -> เลขที่ RI69/12001
export function receiptKey(isoDate) {
  const [y, m] = isoDate.split('-').map(Number);
  return RECEIPT_PREFIX + String((y + 543) % 100).padStart(2, '0') + String(m).padStart(2, '0');
}

// ฐานภาษีหัก ณ ที่จ่าย = ส่วนของยอดก่อน VAT ตามสัดส่วนที่ชำระ (สตางค์)
export const whtBase = (amountSatang, subtotal, total) =>
  Number(total) > 0 ? Math.round((amountSatang * Number(subtotal)) / Number(total)) : 0;

// ยอดที่ชำระแล้วของใบกำกับ (นับเฉพาะใบเสร็จที่ไม่ถูกยกเลิก)
export const PAID_SQL = (alias = 's') =>
  `COALESCE((SELECT SUM(ri.amount) FROM receipt_items ri JOIN receipts r ON r.id = ri.receipt_id
             WHERE ri.sale_id = ${alias}.id AND r.status = 'active'), 0)`;

// ใบกำกับที่ยังค้างชำระ (ทั้งหมด หรือเฉพาะของลูกค้า/ใบที่ระบุ)
export async function unpaidInvoices() {
  return query(
    `SELECT * FROM (
       SELECT s.id, s.doc_no, s.doc_date, s.customer_id, s.cust_name, s.cust_tax_id, s.cust_branch,
              s.subtotal, s.vat_rate, s.total, s.payment_term, ${PAID_SQL('s')} AS paid
         FROM sales s WHERE s.doc_type = 'invoice' AND s.status = 'active') x
      WHERE x.total - x.paid > 0 ORDER BY x.cust_name, x.doc_date, x.id`);
}

export async function createReceipt(b, user) {
  const docDate = /^\d{4}-\d{2}-\d{2}$/.test(b.doc_date || '') ? b.doc_date : todayISO();
  if (!Number.isFinite(Date.parse(docDate)) || new Date(docDate).toISOString().slice(0,10)!==docDate)
    throw new HttpError(400, 'วันที่ใบเสร็จไม่ถูกต้อง');
  if (docDate > todayISO() && b.confirm_advance !== true)
    throw new HttpError(400, 'กรุณายืนยันการรับเงินสำหรับใบเสร็จล่วงหน้า');
  const method = METHODS[b.method] ? b.method : 'transfer';
  const bank = method === 'cash' ? null : str(b.bank, 60) || null;
  const chequeNo = method === 'cheque' ? str(b.cheque_no, 30) : '';
  if (method === 'cheque' && !chequeNo) throw new HttpError(400, 'กรุณาใส่เลขที่เช็ค');
  const chequeDate = method === 'cheque' && /^\d{4}-\d{2}-\d{2}$/.test(b.cheque_date || '') ? b.cheque_date : null;
  const whtPct = WHT_RATES.includes(Number(b.wht_pct)) ? Number(b.wht_pct) : 0;

  const seen = new Set();
  const lines = (Array.isArray(b.lines) ? b.lines : []).map((l, i) => {
    const saleId = Number(l.sale_id);
    if (!Number.isInteger(saleId) || saleId < 1) throw new HttpError(400, 'ใบกำกับที่เลือกไม่ถูกต้อง');
    if (seen.has(saleId)) throw new HttpError(400, 'เลือกใบกำกับซ้ำ');
    seen.add(saleId);
    const amount = money(l.amount, `ยอดชำระบรรทัดที่ ${i + 1} `);
    if (amount <= 0) throw new HttpError(400, `ยอดชำระบรรทัดที่ ${i + 1} ต้องมากกว่า 0`);
    return { saleId, amount };
  });
  if (!lines.length) throw new HttpError(400, 'ยังไม่ได้เลือกใบกำกับที่รับชำระ');
  if (lines.length > MAX_LINES) throw new HttpError(400, `ใบเสร็จหนึ่งใบรับได้ไม่เกิน ${MAX_LINES} ใบกำกับ`);

  const saved = await tx(async (q) => {
    const billing = str(b.billing_no, 30);
    if (billing) {
      const [bill] = await q('SELECT snapshot FROM billings WHERE doc_no=$1 AND doc_date <= $2', [billing, docDate]);
      if (!bill || lines.some(l => !bill.snapshot.items.some(i => i.sale_id === l.saleId))) {
        throw new HttpError(400, 'ตรวจสอบวันที่และรายการในใบวางบิลอ้างอิง');
      }
    }
    let first = null;
    let base = 0;
    for (const l of lines) {
      const [s] = await q(
        `SELECT id, doc_no, doc_type, doc_date, status, customer_id, cust_name, cust_tax_id, cust_branch, cust_address, subtotal, total
           FROM sales WHERE id=$1 FOR UPDATE`, [l.saleId]);
      if (!s || s.doc_type !== 'invoice') throw new HttpError(400, 'ไม่พบใบกำกับที่เลือก');
      if (s.status !== 'active') throw new HttpError(409, `${s.doc_no} ถูกยกเลิกแล้ว`);
      if (String(s.doc_date).slice(0, 10) > docDate) throw new HttpError(400, `วันที่ใบเสร็จต้องไม่ก่อนวันที่ของ ${s.doc_no}`);
      if (!first) first = s;
      else if (first.customer_id ? s.customer_id !== first.customer_id : s.cust_name !== first.cust_name) {
        throw new HttpError(400, 'ใบเสร็จหนึ่งใบรับชำระได้เฉพาะใบกำกับของลูกค้ารายเดียวกัน');
      }
      const [{ paid }] = await q(
        `SELECT COALESCE(SUM(ri.amount),0) AS paid FROM receipt_items ri JOIN receipts r ON r.id = ri.receipt_id
          WHERE ri.sale_id=$1 AND r.status='active'`, [l.saleId]);
      const left = Math.round(Number(s.total) * 100) - Math.round(Number(paid) * 100);
      if (l.amount > left) throw new HttpError(409, `${s.doc_no} ค้างชำระ ฿${(left / 100).toLocaleString('th-TH', { minimumFractionDigits: 2 })} — ยอดที่ใส่เกิน`);
      base += whtBase(l.amount, s.subtotal, s.total);
    }
    const amount = lines.reduce((n, l) => n + l.amount, 0);
    const wht = Math.round((base * whtPct) / 100);
    const received = amount - wht;

    const key = receiptKey(docDate);
    const [{ last }] = await q(
      `INSERT INTO doc_seq (key, last) VALUES ($1, 1)
       ON CONFLICT (key) DO UPDATE SET last = doc_seq.last + 1 RETURNING last`, [key]);
    const [r] = await q(
      `INSERT INTO receipts (doc_no, doc_date, customer_id, cust_name, cust_tax_id, cust_branch, cust_address,
                             method, bank, cheque_no, cheque_date, amount, wht_pct, wht, received, note, created_by, created_by_name, billing_no)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id, doc_no`,
      [docNo(key, last), docDate, first.customer_id, first.cust_name, first.cust_tax_id, first.cust_branch, first.cust_address,
        method, bank, chequeNo || null, chequeDate, amount / 100, whtPct, wht / 100, received / 100,
        str(b.note, 300) || null, user?.id || null, user?.name || null, billing || null]);
    for (const l of lines) {
      await q('INSERT INTO receipt_items (receipt_id, sale_id, amount) VALUES ($1,$2,$3)', [r.id, l.saleId, l.amount / 100]);
    }
    return { ...r, amount, received, cust_name: first.cust_name };
  });
  await logAction(user, 'receipt_create', {
    entity: 'receipt', id: saved.id,
    summary: `ใบเสร็จ ${saved.doc_no} · ${saved.cust_name} · ฿${(saved.received / 100).toLocaleString('th-TH', { minimumFractionDigits: 2 })} (${METHODS[method]}) · ${lines.length} ใบกำกับ`,
  });
  return { id: saved.id, doc_no: saved.doc_no };
}
