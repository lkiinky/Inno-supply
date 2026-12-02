import { tx } from '@/lib/db';
import { adminRoute, json, readBody, str, HttpError, logAction } from '@/lib/auth';
import { getCertSigner, setSetting, cleanSignature } from '@/lib/settings';

export const dynamic = 'force-dynamic';

// ลายเซ็น + ชื่อผู้ลงนามใบ Cer (คนเดียวทั้งบริษัท)
export const GET = adminRoute(async () => json(await getCertSigner()), { role: 'admin' });

// ตั้งค่า { name, signature: data:image/png;base64,... | null = ลบ }  — เฉพาะผู้ดูแล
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
  return json(await getCertSigner());
}, { role: 'admin' });
