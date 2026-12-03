import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, money, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const itemId = async (ctx) => int((await ctx.params).id, { min: 1, name: 'รหัสสินค้า' });

// รายละเอียด + ประวัติเข้าออก 100 รายการล่าสุด
export const GET = adminRoute(async (req, ctx) => {
  const id = await itemId(ctx);
  const [item] = await query('SELECT * FROM items WHERE id=$1', [id]);
  if (!item) throw new HttpError(404, 'ไม่พบสินค้า');
  const moves = await query(
    `SELECT m.id, m.sale_id, m.change, m.reason, m.note, m.created_at, s.doc_no, s.cust_name
       FROM stock_moves m LEFT JOIN sales s ON s.id = m.sale_id
      WHERE m.item_id=$1 ORDER BY m.id DESC LIMIT 100`, [id]);
  return json({ item, moves });
});

// แก้ข้อมูลสินค้า (ไม่แก้จำนวน — จำนวนเปลี่ยนผ่าน POST เท่านั้น เพื่อให้มีประวัติ)
export const PATCH = adminRoute(async (req, ctx, user) => {
  const id = await itemId(ctx);
  const b = await readBody(req);
  const name = str(b.name, 200);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อสินค้า');
  const category = str(b.category, 50);
  if (!category) throw new HttpError(400, 'กรุณาเลือกหมวดสินค้า');
  const priceSt = money(b.price ?? 0, 'ราคาขาย');
  if (priceSt <= 0) throw new HttpError(400, 'กรุณาใส่ราคาขาย/หน่วย (มากกว่า 0)');
  const [it] = await query(
    `UPDATE items SET sku=$2, name=$3, category=$4, spec=$5, unit=$6,
            price_updated_at = CASE WHEN price <> $7 THEN now() ELSE price_updated_at END,
            price=$7, min_qty=$8, active=$9, track_stock=$10, name_en=$11
      WHERE id=$1 RETURNING *`,
    [id, str(b.sku, 50) || null, name, category, str(b.spec, 200) || null,
      str(b.unit, 20) || 'ชิ้น', priceSt / 100, int(b.min_qty ?? 0, { min: 0, max: 1e7, name: 'จุดสั่งเพิ่ม' }),
      b.active !== false, b.track_stock === true, str(b.name_en, 120) || null]
  );
  if (!it) throw new HttpError(404, 'ไม่พบสินค้า');
  await logAction(user, 'item_update', { entity: 'item', id, summary: `แก้สินค้า ${it.name} · ฿${Number(it.price)}${it.active ? '' : ' (ปิดขาย)'}` });
  return json(it);
});

// รับเข้า / ปรับยอด  { mode: 'receive' | 'adjust', qty, note }
//   receive: บวกเพิ่มตามจำนวน   adjust: ตั้งยอดคงเหลือใหม่ตามที่นับได้
export const POST = adminRoute(async (req, ctx, user) => {
  const id = await itemId(ctx);
  const b = await readBody(req);
  const note = str(b.note, 200) || null;
  const item = await tx(async (q) => {
    const [cur] = await q('SELECT qty, track_stock FROM items WHERE id=$1 FOR UPDATE', [id]);
    if (!cur) throw new HttpError(404, 'ไม่พบสินค้า');
    if (!cur.track_stock) throw new HttpError(400, 'สินค้านี้ผลิตตามสั่ง (ไม่นับสต็อก) — เปิด “นับสต็อก” ในแก้ไขข้อมูลก่อน');
    let change;
    if (b.mode === 'adjust') {
      change = int(b.qty, { min: 0, max: 1e7, name: 'ยอดที่นับได้' }) - cur.qty;
    } else {
      change = int(b.qty, { min: 1, max: 1e7, name: 'จำนวนรับเข้า' });
    }
    if (change === 0) throw new HttpError(400, 'ยอดไม่เปลี่ยน');
    const [it] = await q('UPDATE items SET qty = qty + $2 WHERE id=$1 RETURNING *', [id, change]);
    await q('INSERT INTO stock_moves (item_id, change, reason, note) VALUES ($1,$2,$3,$4)',
      [id, change, b.mode === 'adjust' ? 'adjust' : 'receive', note]);
    return { ...it, change };
  });
  await logAction(user, b.mode === 'adjust' ? 'stock_adjust' : 'stock_receive', {
    entity: 'item', id,
    summary: `${b.mode === 'adjust' ? 'ปรับยอด' : 'รับเข้า'} ${item.name} ${item.change > 0 ? '+' : ''}${item.change} → คงเหลือ ${item.qty}${note ? ' · ' + note : ''}`,
  });
  return json(item);
});
