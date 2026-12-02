// ยกเลิกเอกสารแบบผูกกันทั้งสาย: ใบเสนอราคา → ใบกำกับที่ออกจากใบนั้น → ใบเสร็จ + ใบ Cer ของใบกำกับ
// (เลขที่ทุกใบยังอยู่ในระบบตามหลักบัญชี แค่เปลี่ยนสถานะเป็น "ยกเลิก")
import { tx } from '@/lib/db';
import { HttpError, logAction } from '@/lib/auth';
import { DOC_TYPES, docTitle } from '@/lib/docs';

async function chain(q, id, lock) {
  const [s] = await q(`SELECT id, doc_no, doc_type, vat_rate, status, cust_name FROM sales WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
  if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
  if (s.status === 'void') throw new HttpError(409, 'เอกสารนี้ถูกยกเลิกไปแล้ว');
  const invoices = s.doc_type === 'quote'
    ? await q(`SELECT id, doc_no, vat_rate FROM sales WHERE ref_id=$1 AND status='active' ORDER BY id ${lock ? 'FOR UPDATE' : ''}`, [id])
    : [s];
  const ids = invoices.map((x) => x.id);
  const receipts = ids.length ? await q(
    `SELECT r.id, r.doc_no,
            (SELECT string_agg(s2.doc_no, ', ') FROM receipt_items ri2 JOIN sales s2 ON s2.id = ri2.sale_id
              WHERE ri2.receipt_id = r.id AND NOT (ri2.sale_id = ANY($1))) AS others
       FROM receipts r WHERE r.status='active' AND r.id IN (SELECT receipt_id FROM receipt_items WHERE sale_id = ANY($1))
      ORDER BY r.id`, [ids]) : [];
  const certs = ids.length
    ? await q(`SELECT id, cert_no FROM certificates WHERE status='active' AND sale_id = ANY($1) ORDER BY id`, [ids])
    : [];
  return { s, invoices: s.doc_type === 'quote' ? invoices : [], receipts, certs };
}

// รายการทุกใบที่จะถูกยกเลิก (แสดงให้ยืนยันก่อน)
function describe({ s, invoices, receipts, certs }) {
  return [
    { kind: 'sale', id: s.id, no: s.doc_no, label: docTitle(s).label, main: true },
    ...invoices.map((x) => ({ kind: 'sale', id: x.id, no: x.doc_no, label: docTitle({ ...x, doc_type: 'invoice' }).label })),
    ...receipts.map((r) => ({ kind: 'receipt', id: r.id, no: r.doc_no, label: 'ใบเสร็จ', note: r.others ? `รวมยอดของ ${r.others} ด้วย — ใบนั้นจะกลับเป็นค้างชำระ` : null })),
    ...certs.map((c) => ({ kind: 'cert', id: c.id, no: c.cert_no, label: 'ใบ Cer' })),
  ];
}

export async function voidPreview(id) {
  return describe(await tx((q) => chain(q, id, false)));
}

async function voidInvoice(q, id, reason) {
  // คืนสต็อกเฉพาะที่ถูกตัดจริงตอนขาย (สินค้าผลิตตามสั่งไม่ได้ตัด)
  const moves = await q(`SELECT item_id, -change AS qty FROM stock_moves WHERE sale_id=$1 AND reason='sale'`, [id]);
  for (const l of moves) {
    await q('UPDATE items SET qty = qty + $2 WHERE id=$1', [l.item_id, l.qty]);
    await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id, note) VALUES ($1,$2,'void',$3,$4)`, [l.item_id, l.qty, id, reason]);
  }
  await q(`UPDATE sales SET status='void', void_reason=$2 WHERE id=$1`, [id, reason]);
}

export async function voidSale(id, reason, user) {
  const done = await tx(async (q) => {
    const c = await chain(q, id, true);
    const follow = `${reason} (ยกเลิกตาม ${c.s.doc_no})`;
    for (const r of c.receipts) await q(`UPDATE receipts SET status='void', void_reason=$2 WHERE id=$1`, [r.id, follow]);
    for (const x of c.certs) await q(`UPDATE certificates SET status='void', void_reason=$2 WHERE id=$1`, [x.id, follow]);
    for (const inv of c.invoices) await voidInvoice(q, inv.id, follow);
    if (c.s.doc_type === 'invoice') await voidInvoice(q, c.s.id, reason);
    else await q(`UPDATE sales SET status='void', void_reason=$2 WHERE id=$1`, [c.s.id, reason]);
    return { ...c, list: describe(c) };
  });
  const root = `${DOC_TYPES[done.s.doc_type]?.label || 'เอกสาร'} ${done.s.doc_no}`;
  await logAction(user, 'doc_void', { entity: 'sale', id, summary: `ยกเลิก${root} · ${done.s.cust_name} · เหตุผล: ${reason}` });
  for (const x of done.list.slice(1)) {
    const action = x.kind === 'receipt' ? 'receipt_void' : x.kind === 'cert' ? 'cert_void' : 'doc_void';
    await logAction(user, action, { entity: x.kind, id: x.id, summary: `ยกเลิก${x.label} ${x.no} ตาม${root}` });
  }
  return done.list;
}
