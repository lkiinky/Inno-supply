import { tx } from '@/lib/db';
import { adminRoute, json, readBody, str, HttpError, logAction } from '@/lib/auth';
import { getCertSigner, setSetting, cleanSignature } from '@/lib/settings';

export const dynamic = 'force-dynamic';

// ลายเซ็น + ชื่อผู้ลงนามใบ Cer (คนเดียวทั้งบริษัท)
// ไม่ส่งรูปลายเซ็นกลับไปที่หน้าตั้งค่า — บอกแค่ว่ามีแล้วหรือยัง (รูปใช้เฉพาะตอนออกใบ Cer)
const view = async () => { const s = await getCertSigner(); return { name: s.name, hasSignature: !!s.signature }; };
// จัดการลายเซ็น = เฉพาะ Super Admin (การออกใบ Cer ของ admin ยังดึงลายเซ็นมาใช้ได้ผ่าน certs/prefill)
export const GET = adminRoute(async () => json(await view()), { role: 'super' });

// ตั้งค่า { name, signature: data:image/png;base64,... | null = ลบ }  — เฉพาะ Super Admin
export const PUT = adminRoute(async (req, ctx, user) => {
  const b = await readBody(req);
  const name = str(b.name, 80);
  if (/[฀-๿]/.test(name)) throw new HttpError(400, 'ชื่อผู้ลงนามต้องเป็นภาษาอังกฤษ');
  const signature = b.signature === undefined ? undefined : cleanSignature(b.signature);
  await tx(async (q) => {
    await setSetting('cert_signer_name', name || null, q);
    if (signature !== undefined) await setSetting('cert_signature', signature, q);
  });
  await logAction(user, 'cert_signer', {
    summary: `ตั้งผู้ลงนามใบ Cer: ${name || '(ไม่มีชื่อ)'}${signature === undefined ? '' : signature ? ' · อัปโหลดลายเซ็นใหม่' : ' · ลบลายเซ็น'}`,
  });
  return json(await view());
}, { role: 'super' });
