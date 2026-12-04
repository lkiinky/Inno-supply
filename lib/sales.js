// สร้างเอกสารขาย (ใบเสนอราคา / ใบกำกับภาษี) ในธุรกรรมเดียว
import { tx } from '@/lib/db';
import { str, int, money, HttpError, logAction } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { DOC_TYPES, docType, docKey, docNo } from '@/lib/docs';

// จำนวน: ทศนิยมได้ไม่เกิน 2 ตำแหน่ง (เช่น ไม้ขายเป็น ลบ.ฟุต 234.75)
function qtyOf(v, i) {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0 || n > 1e7) throw new HttpError(400, `จำนวนบรรทัดที่ ${i + 1} ไม่ถูกต้อง`);
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - n) > 1e-9) throw new HttpError(400, `จำนวนบรรทัดที่ ${i + 1} ใส่ทศนิยมได้ไม่เกิน 2 ตำแหน่ง`);
  return r;
}

function pct(v, i) {
  const n = Number(v || 0);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new HttpError(400, `ส่วนลดบรรทัดที่ ${i + 1} ต้องอยู่ระหว่าง 0–100%`);
  return Math.round(n * 100) / 100;
}

export async function createSale(b, { refId = null, editId = null, user = null } = {}) {
  const type = editId ? 'quote' : docType(b.type);
  const meta = DOC_TYPES[type];
  const cust = b.customer || {};
  const custName = str(cust.name, 200);
  if (!custName) throw new HttpError(400, 'กรุณาใส่ชื่อลูกค้า');
  const taxId = str(cust.tax_id, 20).replace(/\D/g, '');
  if (taxId && taxId.length !== 13) throw new HttpError(400, 'เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
  const docDate = /^\d{4}-\d{2}-\d{2}$/.test(b.doc_date || '') ? b.doc_date : todayISO();
  // ใบกำกับภาษีออกล่วงหน้าได้ (เช่น เตรียมเอกสารตามวันส่งมอบ) — ใบเสนอราคายังห้ามวันอนาคต
  if (type !== 'invoice' && docDate > todayISO()) throw new HttpError(400, 'วันที่เอกสารเป็นวันล่วงหน้าไม่ได้');
  const vatRate = b.vat === false ? 0 : 7;
  // ใบเสนอราคาแบบราคาต่อหน่วย: เสนอทีละตัว (จำนวน = 1) ลูกค้าสั่งจริงกี่ตัวค่อยใส่ตอนออกใบกำกับ
  const unitOnly = type === 'quote' && b.unit_only === true;
  // ใบกำกับที่ออกจากใบเสนอราคา (ออกได้หลายใบจากใบเสนอราคาเดียว — สั่งซ้ำในราคาเดิม)
  if (!refId && type === 'invoice' && b.ref_id) refId = int(b.ref_id, { min: 1, name: 'ใบเสนอราคาอ้างอิง' });

  const lines = (Array.isArray(b.lines) ? b.lines : []).map((l, i) => {
    const qty = unitOnly ? 1 : qtyOf(l.qty, i);
    const price = money(l.unit_price, `ราคาบรรทัดที่ ${i + 1} `);
    const disc = pct(l.discount_pct, i);
    const name = str(l.name, 200);
    const itemId = l.item_id ? int(l.item_id, { min: 1, name: 'สินค้า' }) : null;
    if (!name && !itemId) throw new HttpError(400, `บรรทัดที่ ${i + 1} ยังไม่ได้เลือกสินค้า`);
    const gross = Math.round(qty * price); // สตางค์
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

  const saved = await tx(async (q) => {
    if (editId) {
      const [cur] = await q('SELECT doc_type, status FROM sales WHERE id=$1 FOR UPDATE', [editId]);
      if (!cur) throw new HttpError(404, 'ไม่พบเอกสาร');
      if (cur.doc_type !== 'quote') throw new HttpError(400, 'แก้ไขได้เฉพาะใบเสนอราคา (ใบกำกับภาษีต้องยกเลิกแล้วออกใหม่)');
      if (cur.status !== 'active') throw new HttpError(409, 'ใบเสนอราคานี้ถูกยกเลิกแล้ว');
      const [conv] = await q(`SELECT doc_no FROM sales WHERE ref_id=$1 AND status='active'`, [editId]);
      if (conv) throw new HttpError(409, `ออกใบกำกับ ${conv.doc_no} จากใบนี้ไปแล้ว แก้ราคาไม่ได้ — ใช้ “คัดลอกเป็นใบใหม่” แทน`);
    }
    if (refId) {
      const [rq] = await q('SELECT doc_type, status FROM sales WHERE id=$1', [refId]);
      if (!rq || rq.doc_type !== 'quote') throw new HttpError(400, 'ไม่พบใบเสนอราคาที่อ้างอิง');
      if (rq.status !== 'active') throw new HttpError(409, 'ใบเสนอราคาที่อ้างอิงถูกยกเลิกแล้ว');
    }
    for (const l of lines) {
      if (!l.itemId) continue;
      const [it] = await q(`SELECT id, name, unit, qty, track_stock FROM items WHERE id=$1 ${meta.cutsStock ? 'FOR UPDATE' : ''}`, [l.itemId]);
      if (!it) throw new HttpError(400, 'ไม่พบสินค้าในรายการ');
      if (!l.name) l.name = it.name;
      if (!l.unit) l.unit = it.unit;
      l.tracked = it.track_stock;
      // สินค้าผลิตตามสั่ง (ไม่นับสต็อก) ขายได้เลย ไม่ตัดยอด
      if (meta.cutsStock && it.track_stock) {
        if (!Number.isInteger(l.qty)) throw new HttpError(400, `"${it.name}" นับสต็อกเป็นจำนวนเต็ม — ใส่จำนวนไม่มีทศนิยม`);
        if (it.qty < l.qty) throw new HttpError(409, `สต็อก "${it.name}" ไม่พอ (เหลือ ${it.qty} ${it.unit})`);
        await q('UPDATE items SET qty = qty - $2 WHERE id=$1', [l.itemId, l.qty]);
      }
    }

    // ลูกค้า: ใช้รายเดิมถ้าเลขภาษี (หรือชื่อเมื่อไม่มีเลขภาษี) ตรงกัน
    const branch = str(cust.branch, 50) || (taxId ? 'สำนักงานใหญ่' : null);
    const address = str(cust.address, 400) || null;
    // เลือกลูกค้าจากรายชื่อ (มี id) = ใช้รายนั้น ไม่งั้นจับคู่จากเลขภาษี+สาขา (หรือชื่อเมื่อไม่มีเลขภาษี)
    // บริษัทเดียวกันคนละสาขา (เลขภาษีเดียวกัน) = ลูกค้าคนละรายการ เพราะที่อยู่บนใบกำกับต่างกัน
    const pickedId = Number(cust.id) || 0;
    let existing = null;
    if (pickedId) {
      [existing] = await q('SELECT id, tax_id, branch FROM customers WHERE id=$1', [pickedId]);
      if (!existing) throw new HttpError(400, 'ไม่พบลูกค้าที่เลือก');
      if (taxId && (existing.tax_id !== taxId || (existing.branch || '') !== (branch || ''))) existing = null; // เปลี่ยนสาขา/เลขภาษีในเอกสาร
    }
    if (!existing) {
      [existing] = taxId
        ? await q(`SELECT id FROM customers WHERE tax_id=$1 AND COALESCE(branch,'')=COALESCE($2,'') ORDER BY id LIMIT 1`, [taxId, branch])
        : await q('SELECT id FROM customers WHERE tax_id IS NULL AND lower(name)=lower($1) ORDER BY id LIMIT 1', [custName]);
    }
    let customerId;
    if (existing) {
      customerId = existing.id;
      // อัปเดตจากเอกสารล่าสุด แต่ช่องที่เอกสารเว้นว่างไว้ ไม่ล้างข้อมูลเดิม
      await q('UPDATE customers SET name=$2, branch=COALESCE($3, branch), address=COALESCE($4, address), phone=COALESCE($5, phone) WHERE id=$1',
        [customerId, custName, branch, address, str(cust.phone, 30) || null]);
    } else {
      [{ id: customerId }] = await q(
        'INSERT INTO customers (name, tax_id, branch, address, phone) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [custName, taxId || null, branch, address, str(cust.phone, 30) || null]);
    }

    const fields = [docDate, customerId, custName, taxId || null, branch, address,
      str(b.attention, 100) || null, str(b.subject, 200) || null, str(b.price_valid, 50) || null,
      str(b.payment_term, 50) || null, str(b.delivery, 50) || null, str(user ? user.name : b.salesperson, 50) || null,
      vatRate, subtotal / 100, discount / 100, vat / 100, total / 100, str(b.note, 300) || null,
      str(b.reference, 100) || null, str(user ? user.phone : b.sales_phone, 30) || null, unitOnly];

    let s;
    if (editId) {
      // แก้ใบเสนอราคาเดิม: เลขที่เดิม แทนรายการทั้งหมดด้วยชุดใหม่
      [s] = await q(
        `UPDATE sales SET doc_date=$2, customer_id=$3, cust_name=$4, cust_tax_id=$5, cust_branch=$6, cust_address=$7,
                attention=$8, subject=$9, price_valid=$10, payment_term=$11, delivery=$12, salesperson=COALESCE(salesperson,$13),
                vat_rate=$14, subtotal=$15, discount=$16, vat=$17, total=$18, note=$19, reference=$20, sales_phone=COALESCE(sales_phone,$21), unit_only=$22
          WHERE id=$1 RETURNING id, doc_no, doc_type`, [editId, ...fields]);
      await q('DELETE FROM sale_items WHERE sale_id=$1', [editId]);
    } else {
      const key = docKey(type, docDate, vatRate);
      const [{ last }] = await q(
        `INSERT INTO doc_seq (key, last) VALUES ($1, 1)
         ON CONFLICT (key) DO UPDATE SET last = doc_seq.last + 1 RETURNING last`, [key]);
      [s] = await q(
        `INSERT INTO sales (doc_no, doc_type, doc_date, customer_id, cust_name, cust_tax_id, cust_branch, cust_address,
                            attention, subject, price_valid, payment_term, delivery, salesperson,
                            vat_rate, subtotal, discount, vat, total, note, reference, sales_phone, unit_only, ref_id, created_by, created_by_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26) RETURNING id, doc_no, doc_type`,
        [docNo(key, last), type, ...fields, refId, user?.id || null, user?.name || null]);
    }

    for (const l of lines) {
      await q(
        'INSERT INTO sale_items (sale_id, item_id, name, qty, unit, unit_price, discount_pct, amount) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [s.id, l.itemId, l.name, l.qty, l.unit, l.price / 100, l.disc, l.amount / 100]);
      if (l.itemId && meta.cutsStock && l.tracked) {
        await q(`INSERT INTO stock_moves (item_id, change, reason, sale_id) VALUES ($1,$2,'sale',$3)`, [l.itemId, -l.qty, s.id]);
      }
    }
    return s;
  });
  const label = DOC_TYPES[saved.doc_type]?.label || 'เอกสาร';
  await logAction(user, editId ? 'doc_edit' : 'doc_create', {
    entity: 'sale', id: saved.id,
    summary: `${label} ${saved.doc_no} · ${custName}${unitOnly ? ' (ราคาต่อหน่วย)' : ' · ฿' + (total / 100).toLocaleString('th-TH', { minimumFractionDigits: 2 })}${refId && !editId ? ' · จากใบเสนอราคา #' + refId : ''}`,
  });
  return saved;
}
