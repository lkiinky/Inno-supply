import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError, logAction } from '@/lib/auth';
import { DOC_TYPES } from '@/lib/docs';
import { createSale } from '@/lib/sales';
import { PAID_SQL } from '@/lib/receipts';
import { todayISO } from '@/lib/format';
import { voidSale, voidPreview } from '@/lib/voiding';

export const dynamic = 'force-dynamic';

const saleId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'เลขรายการ' });

export const GET = adminRoute(async (req, ctx) => {
  const id = await saleId(ctx);
  const [sale] = await query(`SELECT s.*, ${PAID_SQL('s')} AS paid FROM sales s WHERE s.id=$1`, [id]);
  if (!sale) throw new HttpError(404, 'ไม่พบเอกสาร');
  const isInvoice = sale.doc_type === 'invoice';
  const isQuote = sale.doc_type === 'quote';

  const linesP = query('SELECT si.*, it.sku FROM sale_items si LEFT JOIN items it ON it.id = si.item_id WHERE si.sale_id=$1 ORDER BY si.id', [id]);

  // ใบเสนอราคา: นับยอดที่ส่งไปแล้วแต่ละสินค้า (รวมทุกงวด) เทียบกับยอดที่ลูกค้าสั่งตาม PO
  const ordersP = isQuote ? (async () => {
    const [lines, shipped] = await Promise.all([
      linesP,
      query(
        `SELECT COALESCE('i:' || si.item_id::text, 'n:' || si.name) AS k, SUM(si.qty) AS qty
           FROM sale_items si JOIN sales s ON s.id = si.sale_id
          WHERE s.ref_id=$1 AND s.status='active' GROUP BY k`, [id]),
    ]);
    const shipMap = Object.fromEntries(shipped.map((r) => [r.k, Number(r.qty)]));
    return lines.map((l) => ({
      id: l.id, name: l.name, unit: l.unit || '', item_id: l.item_id,
      order_qty: l.order_qty == null ? null : Number(l.order_qty),
      shipped: shipMap[l.item_id ? 'i:' + l.item_id : 'n:' + l.name] || 0,
    }));
  })() : Promise.resolve(null);

  // ใบกำกับที่เป็นงวดของใบเสนอราคาที่ตั้งยอดสั่งตาม PO ไว้: คำนวณยอดคงค้างส่งถึงงวดนี้ (โชว์บนใบส่งสินค้า)
  const poP = (isInvoice && sale.ref_id) ? (async () => {
    const [o] = await query('SELECT po_no, (SELECT SUM(order_qty) FROM sale_items WHERE sale_id=sales.id) AS ordered FROM sales WHERE id=$1', [sale.ref_id]);
    if (!o || (o.ordered == null && !o.po_no)) return null;
    let shipped = 0, unit = '';
    if (o.ordered != null) {
      const [sh, u] = await Promise.all([
        query(
          `SELECT SUM(si.qty) AS shipped FROM sale_items si JOIN sales i ON i.id = si.sale_id
            WHERE i.ref_id=$1 AND i.status='active' AND i.id <= $2`, [sale.ref_id, id]),
        query(
          `SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END AS unit FROM sale_items WHERE sale_id=$1`, [sale.ref_id]),
      ]);
      shipped = Number(sh[0]?.shipped || 0);
      unit = u[0]?.unit || '';
    }
    const ordered = o.ordered == null ? null : Number(o.ordered);
    return { no: o.po_no || '', ordered, shipped, remaining: ordered == null ? null : ordered - shipped, unit };
  })() : Promise.resolve(null);

  // ยิง query ที่ไม่ขึ้นต่อกันพร้อมกัน (ลดรอบไป-กลับ DB) — lines/cust/ref/งวด/ใบเสร็จ/Cer/orders/po/nav
  const [lines, cust, ref, invoices, receipts, certs, orders, po, nav] = await Promise.all([
    linesP,
    sale.customer_id
      ? query('SELECT phone, email, contact, code FROM customers WHERE id=$1', [sale.customer_id]).then((r) => r[0] || null)
      : Promise.resolve(null),
    sale.ref_id
      ? query('SELECT id, doc_no FROM sales WHERE id=$1', [sale.ref_id]).then((r) => r[0] || null)
      : Promise.resolve(null),
    // ใบกำกับทุกงวดที่ออกจากใบเสนอราคานี้ + จำนวนที่ส่งแต่ละงวด
    query(
      `SELECT s.id, s.doc_no, s.doc_date, s.total,
              (SELECT SUM(qty) FROM sale_items WHERE sale_id = s.id) AS qty,
              (SELECT CASE WHEN COUNT(DISTINCT COALESCE(unit, '')) = 1 THEN MIN(unit) END FROM sale_items WHERE sale_id = s.id) AS unit
         FROM sales s WHERE s.ref_id=$1 AND s.status='active' ORDER BY s.doc_date, s.id`, [id]),
    // ใบเสร็จที่รับชำระใบนี้
    isInvoice ? query(
      `SELECT r.id, r.doc_no, r.doc_date, r.status, ri.amount FROM receipt_items ri JOIN receipts r ON r.id = ri.receipt_id
        WHERE ri.sale_id=$1 ORDER BY r.doc_date, r.id`, [id]) : Promise.resolve([]),
    // ใบ Cer (ISPM 15) ที่ออกคู่กับใบกำกับนี้
    isInvoice ? query(`SELECT id, cert_no, status FROM certificates WHERE sale_id=$1 ORDER BY id`, [id]) : Promise.resolve([]),
    ordersP,
    poP,
    // เลื่อนดูใบก่อนหน้า/ถัดไป (ชนิดเดียวกัน เรียงตามวันที่-เลข) · older=เก่ากว่า, newer=ใหม่กว่า
    query(
      `SELECT
         (SELECT id FROM sales WHERE doc_type=$2 AND (doc_date, id) < ($3, $1) ORDER BY doc_date DESC, id DESC LIMIT 1) AS older,
         (SELECT id FROM sales WHERE doc_type=$2 AND (doc_date, id) > ($3, $1) ORDER BY doc_date ASC, id ASC LIMIT 1) AS newer`,
      [id, sale.doc_type, sale.doc_date]).then((r) => r[0]),
  ]);

  return json({ ...sale, certs, lines, orders, po, nav, cust_phone: cust?.phone || null, cust_email: cust?.email || null, cust_contact: cust?.contact || null, cust_code: cust?.code || null, ref, invoices, converted: invoices[0] || null, receipts });
});

// แก้ไขใบเสนอราคา (เลขที่เดิม) — ราคาไม้ไม่คงที่ แก้ราคาได้จนกว่าจะออกใบกำกับ
export const PUT = adminRoute(async (req, ctx, user) => json(await createSale(await readBody(req), { editId: await saleId(ctx), user })));

// action: 'void' = ยกเลิก (เลขที่ยังอยู่ คืนสต็อกถ้าเป็นใบกำกับ)
//         'convert' = ออกใบกำกับภาษีจากใบเสนอราคาด้วยจำนวนเดิม (ใบเสนอราคาแบบราคาต่อหน่วยต้องใส่จำนวนจริงผ่านฟอร์มแทน)
export const POST = adminRoute(async (req, ctx, user) => {
  const id = await saleId(ctx);
  const b = await readBody(req);

  // ตั้ง/แก้ยอดที่ลูกค้าสั่งตาม PO ของใบเสนอราคา (ไม่กระทบราคา/บัญชี — แก้ได้แม้ออกใบกำกับไปแล้ว)
  if (b.action === 'set_order') {
    const [s] = await query('SELECT doc_no, doc_type FROM sales WHERE id=$1', [id]);
    if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
    if (s.doc_type !== 'quote') throw new HttpError(400, 'ตั้งยอดสั่งตาม PO ได้เฉพาะใบเสนอราคา');
    const orders = b.orders && typeof b.orders === 'object' ? b.orders : {};
    const parse = (v) => {
      if (v === '' || v == null) return null;
      const n = Number(String(v).replace(/,/g, ''));
      if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new HttpError(400, 'จำนวนที่สั่งไม่ถูกต้อง');
      return Math.round(n * 100) / 100;
    };
    const updates = Object.entries(orders).map(([lineId, v]) => [int(lineId, { min: 1, name: 'รายการ' }), parse(v)]);
    const poNo = b.po_no === undefined ? undefined : (str(b.po_no, 50) || null);
    await tx(async (q) => {
      if (poNo !== undefined) await q('UPDATE sales SET po_no=$2 WHERE id=$1', [id, poNo]);
      for (const [lineId, oq] of updates) await q('UPDATE sale_items SET order_qty=$2 WHERE id=$1 AND sale_id=$3', [lineId, oq, id]);
    });
    await logAction(user, 'quote_order_qty', { entity: 'sale', id, summary: `ตั้งยอดสั่งตาม PO · ${s.doc_no}${poNo ? ' · PO ' + poNo : ''}` });
    return json({ ok: true });
  }

  if (b.action === 'convert') {
    const [s] = await query('SELECT * FROM sales WHERE id=$1', [id]);
    if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
    if (s.doc_type !== 'quote') throw new HttpError(400, 'แปลงได้เฉพาะใบเสนอราคา');
    if (s.status !== 'active') throw new HttpError(409, 'ใบเสนอราคานี้ถูกยกเลิกแล้ว');
    if (s.unit_only) throw new HttpError(400, 'ใบเสนอราคาแบบราคาต่อหน่วย — กรุณาใส่จำนวนที่ลูกค้าสั่งในฟอร์มออกใบกำกับ');
    const lines = await query('SELECT * FROM sale_items WHERE sale_id=$1 ORDER BY id', [id]);
    const inv = await createSale({
      type: 'invoice', doc_date: todayISO(), vat: Number(s.vat_rate) > 0,
      customer: { id: s.customer_id, name: s.cust_name, tax_id: s.cust_tax_id, branch: s.cust_branch, address: s.cust_address },
      attention: s.attention, subject: s.subject, payment_term: s.payment_term, delivery: s.delivery,
      price_valid: s.price_valid, note: s.note,
      reference: [s.doc_no, s.reference].filter(Boolean).join(' / '),
      lines: lines.map((l) => ({ item_id: l.item_id, name: l.name, qty: l.qty, unit: l.unit, unit_price: l.unit_price, discount_pct: l.discount_pct })),
    }, { refId: id, user });
    return json(inv, 201);
  }

  if (b.action !== 'void') throw new HttpError(400, 'คำสั่งไม่ถูกต้อง');
  // ยกเลิกทั้งสาย: preview = ดูก่อนว่ามีใบไหนบ้างที่จะถูกยกเลิกด้วย
  if (b.preview) return json({ affected: await voidPreview(id) });
  const reason = str(b.reason, 200);
  if (!reason) throw new HttpError(400, 'กรุณาใส่เหตุผลที่ยกเลิก');
  return json({ ok: true, voided: await voidSale(id, reason, user) });
});
