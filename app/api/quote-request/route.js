// รับคำขอใบเสนอราคาจากฟอร์มบนหน้าเว็บ (สาธารณะ ไม่ต้องล็อกอิน)
import { query } from '@/lib/db';
import { json, str } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_PER_HOUR = 5;

export async function POST(req) {
  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);
  }
  // กับดักบอท: ช่องที่คนมองไม่เห็น ถ้ามีค่า = บอท (ตอบเหมือนสำเร็จ แต่ไม่บันทึก)
  if (b.website) return json({ ok: true });

  const name = str(b.name, 100);
  const phone = str(b.phone, 30);
  if (!name || !phone) return json({ error: 'กรุณากรอกชื่อและเบอร์โทรศัพท์' }, 400);
  if (phone.replace(/\D/g, '').length < 9) return json({ error: 'เบอร์โทรศัพท์ไม่ถูกต้อง' }, 400);
  const email = str(b.email, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'อีเมลไม่ถูกต้อง' }, 400);

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  try {
    const [{ n }] = await query(`SELECT COUNT(*)::int AS n FROM leads WHERE ip=$1 AND created_at > now() - interval '1 hour'`, [ip]);
    if (n >= MAX_PER_HOUR) return json({ error: 'ส่งคำขอบ่อยเกินไป กรุณาโทรหาเรา หรือรอสักครู่แล้วลองใหม่' }, 429);
    await query(
      'INSERT INTO leads (name, company, phone, email, product, detail, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [name, str(b.company, 150) || null, phone, email || null, str(b.product, 100) || null, str(b.detail, 2000) || null, ip]);
    return json({ ok: true }, 201);
  } catch (e) {
    console.error(e);
    return json({ error: 'ระบบขัดข้อง กรุณาโทรหาเราแทน' }, 500);
  }
}
