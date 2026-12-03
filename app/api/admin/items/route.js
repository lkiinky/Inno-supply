import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, money, HttpError, logAction } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายการสินค้า / ราคา
export const GET = adminRoute(async (req) => {
  const all = new URL(req.url).searchParams.get('all') === '1';
  const rows = await query(
    `SELECT id, sku, name, name_en, category, spec, unit, price, qty, min_qty, active, track_stock, price_updated_at
       FROM items ${all ? '' : 'WHERE active'} ORDER BY active DESC, category NULLS LAST, name`
  );
  return json(rows);
});

// เพิ่มสินค้าใหม่ (ค่าเริ่มต้น = ผลิตตามสั่ง ไม่นับสต็อก)
export const POST = adminRoute(async (req, ctx, user) => {
  const b = await readBody(req);
  const name = str(b.name, 200);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อสินค้า');
  const category = str(b.category, 50);
  if (!category) throw new HttpError(400, 'กรุณาเลือกหมวดสินค้า');
  const priceSt = money(b.price ?? 0, 'ราคาขาย');
  if (priceSt <= 0) throw new HttpError(400, 'กรุณาใส่ราคาขาย/หน่วย (มากกว่า 0)');
  const track = b.track_stock === true;
  const qty = track ? int(b.qty ?? 0, { min: 0, max: 1e7, name: 'จำนวนตั้งต้น' }) : 0;
  const item = await tx(async (q) => {
    const [it] = await q(
      `INSERT INTO items (sku, name, name_en, category, spec, unit, price, qty, min_qty, track_stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [str(b.sku, 50) || null, name, str(b.name_en, 120) || null, str(b.category, 50) || null, str(b.spec, 200) || null,
        str(b.unit, 20) || 'ชิ้น', money(b.price ?? 0) / 100, qty,
        track ? int(b.min_qty ?? 0, { min: 0, max: 1e7, name: 'จุดสั่งเพิ่ม' }) : 0, track]
    );
    if (qty > 0) await q(`INSERT INTO stock_moves (item_id, change, reason, note) VALUES ($1,$2,'receive','ยอดตั้งต้น')`, [it.id, qty]);
    return it;
  });
  await logAction(user, 'item_create', { entity: 'item', id: item.id, summary: `เพิ่มสินค้า ${item.name} · ฿${Number(item.price)}` });
  return json(item, 201);
});

// ปรับราคาตามตลาดทีละหลายรายการ { pct: -100..+500, category?: string|null, round: 1|5|10, dry?: true }
export const PATCH = adminRoute(async (req, ctx, user) => {
  const b = await readBody(req);
  const pct = Number(b.pct);
  if (!Number.isFinite(pct) || pct <= -100 || pct > 500 || pct === 0) throw new HttpError(400, 'เปอร์เซ็นต์ไม่ถูกต้อง');
  const step = [1, 5, 10].includes(Number(b.round)) ? Number(b.round) : 1;
  const cat = b.category ? str(b.category, 50) : null;
  const items = await query(
    `SELECT id, name, price FROM items WHERE active AND price > 0 ${cat ? 'AND category=$1' : ''} ORDER BY name`, cat ? [cat] : []);
  const changes = items.map((it) => {
    const next = Math.max(step, Math.round((Number(it.price) * (100 + pct)) / 100 / step) * step);
    return { id: it.id, name: it.name, old: Number(it.price), price: next };
  });
  if (b.dry) return json({ changes });
  await tx(async (q) => {
    for (const c of changes) await q('UPDATE items SET price=$2, price_updated_at=now() WHERE id=$1', [c.id, c.price]);
  });
  await logAction(user, 'item_price_bulk', { summary: `ปรับราคา ${pct > 0 ? '+' : ''}${pct}% ${cat ? 'หมวด ' + cat : 'ทุกหมวด'} (${changes.length} รายการ)` });
  return json({ ok: true, updated: changes.length, changes });
});
