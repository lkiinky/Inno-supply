import { query } from '@/lib/db';
import { str, HttpError } from '@/lib/auth';

// ตรวจและเตรียมข้อมูลลูกค้าจากฟอร์ม (ใช้ทั้งเพิ่มและแก้)
export async function cleanCustomer(b, selfId = 0) {
  const name = str(b.name, 200);
  if (!name) throw new HttpError(400, 'กรุณาใส่ชื่อลูกค้า');
  const taxId = str(b.tax_id, 20).replace(/\D/g, '');
  if (taxId && taxId.length !== 13) throw new HttpError(400, 'เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
  const branch = str(b.branch, 50) || (taxId ? 'สำนักงานใหญ่' : null);
  if (taxId) {
    // บริษัทเดียวกันคนละสาขาใช้เลขภาษีเดียวกันได้ — ซ้ำเฉพาะเลขภาษี+สาขาเดียวกัน
    const [dup] = await query(`SELECT name FROM customers WHERE tax_id=$1 AND COALESCE(branch,'')=COALESCE($2,'') AND id<>$3`, [taxId, branch, selfId]);
    if (dup) throw new HttpError(409, `เลขภาษีและสาขานี้เป็นของ “${dup.name}” อยู่แล้ว`);
  } else {
    const [dup] = await query('SELECT name FROM customers WHERE tax_id IS NULL AND lower(name)=lower($1) AND id<>$2', [name, selfId]);
    if (dup) throw new HttpError(409, `มีลูกค้าชื่อ “${dup.name}” อยู่แล้ว`);
  }
  // ชื่อ/ที่อยู่ภาษาอังกฤษ (ใช้บนใบ Cer)
  const nameEn = str(b.name_en, 200);
  if (/[฀-๿]/.test(nameEn)) throw new HttpError(400, 'ชื่อภาษาอังกฤษมีตัวอักษรไทยปนอยู่');
  const email = str(b.email, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'อีเมลไม่ถูกต้อง');
  return [name, taxId || null, branch, str(b.address, 400) || null,
    str(b.phone, 30) || null, email || null, str(b.payment_term, 30) || null, str(b.contact, 100) || null,
    str(b.salesperson, 50) || null, nameEn || null, str(b.address_en, 400).replace(/\r/g, '') || null, str(b.code, 20) || null];
}
