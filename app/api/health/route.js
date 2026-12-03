import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Endpoint เบาๆ สำหรับ keep-warm: ยิง SELECT 1 กันไม่ให้ Neon (DB) หลับ (auto-suspend)
// วิธีใช้: ตั้ง ping ภายนอกฟรี (เช่น cron-job.org / UptimeRobot) มาที่ /api/health
//        ทุก ~5 นาที เฉพาะช่วงเวลาทำงาน — ครั้งแรกหลัง DB หลับจะได้ไม่ช้าเวลาพนักงานกดจริง
export async function GET() {
  try {
    await query('SELECT 1');
    return Response.json({ ok: true, t: Date.now() });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
