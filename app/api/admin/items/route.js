import { query, tx } from '@/lib/db';
import { adminRoute, json, readBody, str, int, money, HttpError } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายการสินค้าในคลัง
export const GET = adminRoute(async (req) => {
  const all = new URL(req.url).searchParams.get('all') === '1';
  const rows = await query(
    `SELECT id, sku, name, category, spec, unit, price, qty, min_qty, active
       FROM items ${all ? '' : 'WHERE active'} ORDER BY active DESC, category NULLS LAST, name`
  );
  return json(rows);
});

// เพิ่มสินค้าใหม่ (พร้อมจำนวนตั้งต้น)
export const POST = adminRoute(async (req) => {
  const b = await readBody(req);
  const name = str(b.name, 200);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อสินค้า');
  const qty = int(b.qty ?? 0, { min: 0, max: 1e7, name: 'จำนวนตั้งต้น' });
  const item = await tx(async (q) => {
    const [it] = await q(
      `INSERT INTO items (sku, name, category, spec, unit, price, qty, min_qty)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [str(b.sku, 50) || null, name, str(b.category, 50) || null, str(b.spec, 200) || null,
        str(b.unit, 20) || 'ชิ้น', money(b.price ?? 0) / 100, qty, int(b.min_qty ?? 0, { min: 0, max: 1e7, name: 'จุดสั่งเพิ่ม' })]
    );
    if (qty > 0) await q(`INSERT INTO stock_moves (item_id, change, reason, note) VALUES ($1,$2,'receive','ยอดตั้งต้น')`, [it.id, qty]);
    return it;
  });
  return json(item, 201);
});
