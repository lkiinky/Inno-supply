import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, int, HttpError } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายชื่อพนักงานขาย + เบอร์ (เบอร์จะแสดงบนเอกสารที่คนนั้นออก)
export const GET = adminRoute(async () =>
  json(await query('SELECT id, name, phone, active FROM salespeople ORDER BY active DESC, name')));

export const POST = adminRoute(async (req) => {
  const b = await readBody(req);
  const name = str(b.name, 50);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อ');
  const phone = str(b.phone, 30) || null;
  if (b.id) {
    const [r] = await query('UPDATE salespeople SET name=$2, phone=$3, active=$4 WHERE id=$1 RETURNING *',
      [int(b.id, { min: 1 }), name, phone, b.active !== false]);
    if (!r) throw new HttpError(404, 'ไม่พบรายชื่อ');
    return json(r);
  }
  const [r] = await query('INSERT INTO salespeople (name, phone) VALUES ($1,$2) RETURNING *', [name, phone]);
  return json(r, 201);
});
