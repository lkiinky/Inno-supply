import { exportBackup } from '@/lib/backup';
import { adminRoute, logAction } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';



// สำรองข้อมูลทั้งหมดเป็นไฟล์ JSON (เก็บไว้ในเครื่อง/Google Drive ทุกเดือน)
export const GET = adminRoute(async (req, ctx, user) => {
  const backup = await exportBackup();
  await logAction(user, 'backup', { summary: 'ดาวน์โหลดไฟล์สำรองข้อมูล' });
  const body = JSON.stringify(backup, null, 1);
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="inno-supply-backup-${todayISO()}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}, { role: 'admin' });
