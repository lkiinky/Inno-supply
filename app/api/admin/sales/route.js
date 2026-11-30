import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, money, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

const monthRange = (ym) => {
  if (!/^\d{4}-\d{2}$/.test(ym || '')) throw new HttpError(400, 'เดือนไม่ถูกต้อง');
  const [y, m] = ym.split('-').map(Number);
  const end = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return [`${ym}-01`, end];
};

// รายการขายของเดือน ?month=YYYY-MM
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  const [from, to] = monthRange(sp.get('month') || todayISO().slice(0, 7));
  const rows = await query(
    `SELECT id, doc_no, doc_date, cust_name, cust_tax_id, salesperson, subtotal, vat, total, status
       FROM sales WHERE doc_date >= $1 AND doc_date < $2 ORDER BY doc_date DESC, id DESC`, [from, to]);
  return json(rows);
});

// สร้างรายการขาย + ใบกำกับภาษี: ตัดสต็อก ออกเลขที่เอกสาร ในธุรกรรมเดียว
export const POST = adminRoute(async (req) => {
  const b = await readBody(req);
  const cust = b.customer || {};
  const custName = str(cust.name, 200);
  if (!custName) throw new HttpError(400, 'กรุณาใส่ชื่อลูกค้า');
  const taxId = str(cust.tax_id, 20).replace(/[^0-9]/g, '');
  if (taxId && taxId.length !== 13) throw new HttpError(400, 'เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
  const docDate = /^\d{4}-\d{2}-\d{2}$/.test(b.doc_date || '') ? b.doc_date : todayISO();
  const vatRate = b.vat === false ? 0 : 7;

  const lines = (Array.isArray(b.lines) ? b.lines : []).map((l, i) => {
    const qty = int(l.qty, { min: 1, max: 1e7, name: `จำนวนบรรทัดที่ ${i + 1} ` });
    const price = money(l.unit_price, `ราคาบรรทัดที่ ${i + 1} `);
    const name = str(l.name, 200);
    const itemId = l.item_id ? int(l.item_id, { min: 1, name: 'สินค้า' }) : null;
    if (!name && !itemId) throw new HttpError(400, `บรรทัดที่ ${i + 1} ยังไม่ได้เลือกสินค้า`);
    return { itemId, name, qty, price, unit: str(l.unit, 20) || null, amount: qty * price };
  });
  if (!lines.length) throw new HttpError(400, 'ยังไม่มีรายการสินค้า');
  if (lines.length > 50) throw new HttpError(400, 'รายการเยอะเกินไป');

  const subtotal = lines.reduce((s, l) => s + l.amount, 0); // สตางค์
  const vat = Math.round((subtotal * vatRate) / 100);
  const total = subtotal + vat;

  const sale = await tx(async (q) => {
    // ตัดสต็อก (ล็อกแถวก่อน กันขายเกิน)
    for (const l of lines) {
      if (!l.itemId) continue;
      const [it] = await q('SELECT id, name, unit, qty, active FROM items WHERE id=$1 FOR UPDATE', [l.itemId]);
      if (!it) throw new HttpError(400, 'ไม่พบสินค้าในคลัง');
      if (it.qty < l.qty) throw new HttpError(409, `สต็อก "${it.name}" ไม่พอ (เหลือ ${it.qty} ${it.unit})`);
      if (!l.name) l.name = it.name;
      if (!l.unit) l.unit = it.unit;
      await q('UPDATE items SET qty = qty - $2 WHERE id=$1', [l.itemId, l.qty]);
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
      await q('UPDATE customers SET name=$2, branch=$3, address=$4, phone=COALESCE($5, phone), email=COALESCE($6, email) WHERE id=$1',
        [customerId, custName, branch, address, str(cust.phone, 30) || null, str(cust.email, 100) || null]);
    } else {
      [{ id: customerId }] = await q(
        'INSERT INTO customers (name, tax_id, branch, address, phone, email) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [custName, taxId || null, branch, address, str(cust.phone, 30) || null, str(cust.email, 100) || null]);
    }

    // เลขที่เอกสารเรียงต่อกันรายปี: INV2026-0001
    const year = Number(docDate.slice(0, 4));
    const [{ last }] = await q(
      `INSERT INTO doc_counters (year, last) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET last = doc_counters.last + 1 RETURNING last`, [year]);
    const docNo = `INV${year}-${String(last).padStart(4, '0')}`;

    const [s] = await q(
      `INSERT INTO sales (doc_no, doc_date, customer_id, cust_name, cust_tax_id, cust_branch, cust_address,
                          salesperson, vat_rate, subtotal, vat, total, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id, doc_no`,
      [docNo, docDate, customerId, custName, taxId || null, branch, address, str(b.salesperson, 50) || null,
        vatRate, subtotal / 100, vat / 100, total / 100, str(b.note, 300) || null]);

    for (const l of lines) {
      await q(
        'INSERT INTO sale_items (sale_id, item_id, name, qty, unit, unit_price, amount) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [s.id, l.itemId, l.name, l.qty, l.unit, l.price / 100, l.amount / 100]);
      if (l.itemId) {
        await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id) VALUES ($1,$2,'sale',$3)`, [l.itemId, -l.qty, s.id]);
      }
    }
    return s;
  });
  return json(sale, 201);
});
