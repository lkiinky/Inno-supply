import { query } from '@/lib/db';
import { adminRoute, json } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// รายชื่อผู้ใช้ที่ใช้งานอยู่ (ทุกคนที่ล็อกอินดูได้) — ใช้เลือก "เซลล์ที่ดูแล" ของลูกค้า
export const GET = adminRoute(async () =>
  json(await query('SELECT id, name, phone FROM users WHERE active ORDER BY name')));
