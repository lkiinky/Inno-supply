import { query } from '@/lib/db';
import { adminRoute, logAction } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

const TABLES = ['items', 'customers', 'sales', 'sale_items', 'receipts', 'receipt_items', 'billings', 'certificates', 'stock_moves', 'salespeople', 'leads', 'doc_seq'];

// สำรองข้อมูลทั้งหมดเป็นไฟล์ JSON (เก็บไว้ในเครื่อง/Google Drive ทุกเดือน)
export const GET = adminRoute(async (req, ctx, user) => {
  const data = {};
  const rows = await Promise.all(TABLES.map((t) => query(`SELECT * FROM ${t} ORDER BY 1`)));
  TABLES.forEach((t, i) => { data[t] = rows[i]; });
  await logAction(user, 'backup', { summary: 'ดาวน์โหลดไฟล์สำรองข้อมูล' });
  const body = JSON.stringify({ app: 'inno-supply', exported_at: new Date().toISOString(), tables: data }, null, 1);
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="inno-supply-backup-${todayISO()}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}, { role: 'admin' });
