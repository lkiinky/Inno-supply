import { adminRoute, json } from '@/lib/auth';
import { unpaidInvoices } from '@/lib/receipts';

export const dynamic = 'force-dynamic';

// ใบกำกับ/ใบส่งของที่ยังค้างชำระทั้งหมด (สำหรับเลือกตอนออกใบเสร็จ)
export const GET = adminRoute(async () => json(await unpaidInvoices()));
