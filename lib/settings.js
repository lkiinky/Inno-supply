// ค่าตั้งของบริษัทที่เก็บในฐานข้อมูล (ไม่อยู่ในโค้ด เพราะ repo เป็น Public)
import { query } from '@/lib/db';
import { HttpError } from '@/lib/auth';

export async function getSettings(keys) {
  const rows = await query('SELECT key, value FROM settings WHERE key = ANY($1)', [keys]);
  return Object.fromEntries(keys.map((k) => [k, rows.find((r) => r.key === k)?.value ?? null]));
}

export async function setSetting(key, value, q = query) {
  await q(
    `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, value]);
}

// ลายเซ็นผู้ลงนามใบ Cer (คนเดียวทั้งบริษัท)
export const CERT_SIGNER_KEYS = ['cert_signer_name', 'cert_signature'];
const MAX_SIGNATURE = 400_000; // data URL ~300 KB

export async function getCertSigner() {
  const s = await getSettings(CERT_SIGNER_KEYS);
  return { name: s.cert_signer_name || '', signature: s.cert_signature || null };
}

export function cleanSignature(v) {
  if (v == null || v === '') return null;
  const s = String(v);
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s)) throw new HttpError(400, 'ไฟล์ลายเซ็นไม่ถูกต้อง');
  if (s.length > MAX_SIGNATURE) throw new HttpError(400, 'ไฟล์ลายเซ็นใหญ่เกินไป');
  return s;
}
