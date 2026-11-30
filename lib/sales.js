// สร้างเอกสารขาย (ใบเสนอราคา / ใบกำกับภาษี) ในธุรกรรมเดียว
import { tx } from '@/lib/db';
import { str, int, money, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { DOC_TYPES, docType, docKey, docNo } from '@/lib/docs';

function pct(v, i) {
  const n = Number(v || 0);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new HttpError(400, `ส่วนลดบรรทัดที่ ${i + 1} ต้องอยู่ระหว่าง 0–100%`);
  return Math.round(n * 100) / 100;
}

export async function createSale(b, { refId = null } = {}) {
  const type = docType(b.type);
  const meta = DOC_TYPES[type];
  const cust = b.customer || {};
  const custName = str(cust.name, 200);
  if (!custName) throw new HttpError(400, 'กรุณาใส่ชื่อลูกค้า');
  const taxId = str(cust.tax_id, 20).replace(/\D/g, '');
  if (taxId && taxId.length !== 13) throw new HttpError(400, 'เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
  const docDate = /^\d{4}-\d{2}-\d{2}$/.test(b.doc_date || '') ? b.doc_date : todayISO();
  const vatRate = b.vat === false ? 0 : 7;

  const lines = (Array.isArray(b.lines) ? b.lines : []).map((l, i) => {
    const qty = int(l.qty, { min: 1, max: 1e7, name: `จำนวนบรรทัดที่ ${i + 1} ` });
    const price = money(l.unit_price, `ราคาบรรทัดที่ ${i + 1} `);
    const disc = pct(l.discount_pct, i);
    const name = str(l.name, 200);
    const itemId = l.item_id ? int(l.item_id, { min: 1, name: 'สินค้า' }) : null;
    if (!name && !itemId) throw new HttpError(400, `บรรทัดที่ ${i + 1} ยังไม่ได้เลือกสินค้า`);
    const gross = qty * price; // สตางค์
    const amount = Math.round((gross * (100 - disc)) / 100);
    return { itemId, name, qty, price, disc, unit: str(l.unit, 20) || null, gross, amount };
  });
  if (!lines.length) throw new HttpError(400, 'ยังไม่มีรายการสินค้า');
  if (lines.length > 50) throw new HttpError(400, 'รายการเยอะเกินไป');

  const gross = lines.reduce((s, l) => s + l.gross, 0);
  const subtotal = lines.reduce((s, l) => s + l.amount, 0); // หลังหักส่วนลด = ฐานภาษี
  const discount = gross - subtotal;
  const vat = Math.round((subtotal * vatRate) / 100);
  const total = subtotal + vat;

  return tx(async (q) => {
    for (const l of lines) {
      if (!l.itemId) continue;
      const [it] = await q(`SELECT id, name, unit, qty FROM items WHERE id=$1 ${meta.cutsStock ? 'FOR UPDATE' : ''}`, [l.itemId]);
      if (!it) throw new HttpError(400, 'ไม่พบสินค้าในคลัง');
      if (!l.name) l.name = it.name;
      if (!l.unit) l.unit = it.unit;
      if (meta.cutsStock) {
        if (it.qty < l.qty) throw new HttpError(409, `สต็อก "${it.name}" ไม่พอ (เหลือ ${it.qty} ${it.unit})`);
        await q('UPDATE items SET qty = qty - $2 WHERE id=$1', [l.itemId, l.qty]);
      }
    }

    // ลูกค้า: ใช้รายเดิมถ้าเลขภาษี (หรือชื่อเมื่อไม่มีเลขภาษี) ตรงกัน
    const branch = str(cust.branch, 50) || (taxId ? 'สำนักงานใหญ่' : null);
    const address = str(cust.address, 400) || null;
    const [existing] = taxId
      ? await q('SELECT id FROM customers WHERE tax_id=$1 ORDER BY id LIMIT 1', [taxId])
      : await q('SELECT id FROM customers WHERE tax_id IS NULL AND lower(name)=lower($1) ORDER BY id LIMIT 1', [custName]);
    let customerId;
    if (existing) {
      customerId = existing.id;
      await q('UPDATE customers SET name=$2, branch=$3, address=$4, phone=COALESCE($5, phone) WHERE id=$1',
        [customerId, custName, branch, address, str(cust.phone, 30) || null]);
    } else {
      [{ id: customerId }] = await q(
        'INSERT INTO customers (name, tax_id, branch, address, phone) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [custName, taxId || null, branch, address, str(cust.phone, 30) || null]);
    }

    const key = docKey(type, docDate);
    const [{ last }] = await q(
      `INSERT INTO doc_seq (key, last) VALUES ($1, 1)
       ON CONFLICT (key) DO UPDATE SET last = doc_seq.last + 1 RETURNING last`, [key]);
    const no = docNo(key, last);

    const [s] = await q(
      `INSERT INTO sales (doc_no, doc_type, doc_date, customer_id, cust_name, cust_tax_id, cust_branch, cust_address,
                          attention, subject, price_valid, payment_term, delivery, salesperson,
                          vat_rate, subtotal, discount, vat, total, note, ref_id, reference, sales_phone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) RETURNING id, doc_no, doc_type`,
      [no, type, docDate, customerId, custName, taxId || null, branch, address,
        str(b.attention, 100) || null, str(b.subject, 200) || null, str(b.price_valid, 50) || null,
        str(b.payment_term, 50) || null, str(b.delivery, 50) || null, str(b.salesperson, 50) || null,
        vatRate, subtotal / 100, discount / 100, vat / 100, total / 100, str(b.note, 300) || null, refId,
        str(b.reference, 100) || null, str(b.sales_phone, 30) || null]);

    for (const l of lines) {
      await q(
        'INSERT INTO sale_items (sale_id, item_id, name, qty, unit, unit_price, discount_pct, amount) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [s.id, l.itemId, l.name, l.qty, l.unit, l.price / 100, l.disc, l.amount / 100]);
      if (l.itemId && meta.cutsStock) {
        await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id) VALUES ($1,$2,'sale',$3)`, [l.itemId, -l.qty, s.id]);
      }
    }
    return s;
  });
}
