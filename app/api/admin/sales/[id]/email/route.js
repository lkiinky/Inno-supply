import { query } from '@/lib/db';
import { adminRoute, json, readBody, str, int, isEmail, HttpError, logAction } from '@/lib/auth';
import { docTitle } from '@/lib/docs';
import { sendMail, mailReady } from '@/lib/mailer';

export const dynamic = 'force-dynamic';

const MAX_PDF = 4_000_000; // base64 (~3 MB PDF) — Vercel รับ body ได้ราว 4.5 MB

// ใช้เช็กก่อนเปิดฟอร์มว่าตั้งค่าอีเมลแล้วหรือยัง
export const GET = adminRoute(async () => json({ ready: mailReady() }));

// ส่งเอกสารทางอีเมล { to, cc?, subject, message, pdf(base64), filename }
export const POST = adminRoute(async (req, ctx, user) => {
  const id = int((await ctx.params).id, { min: 1, name: 'เลขรายการ' });
  const b = await readBody(req);
  const [s] = await query('SELECT id, doc_no, doc_type, vat_rate, cust_name, status FROM sales WHERE id=$1', [id]);
  if (!s) throw new HttpError(404, 'ไม่พบเอกสาร');
  if (s.status === 'void') throw new HttpError(409, 'เอกสารนี้ถูกยกเลิกแล้ว ส่งให้ลูกค้าไม่ได้');

  const list = (v) => String(v || '').split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const to = list(b.to);
  const cc = list(b.cc);
  if (!to.length) throw new HttpError(400, 'กรุณาใส่อีเมลผู้รับ');
  if (to.length + cc.length > 5) throw new HttpError(400, 'ส่งได้ไม่เกิน 5 อีเมลต่อครั้ง');
  const bad = [...to, ...cc].find((e) => !isEmail(e));
  if (bad) throw new HttpError(400, `อีเมลไม่ถูกต้อง: ${bad}`);

  const pdf = String(b.pdf || '');
  if (!pdf || pdf.length > MAX_PDF || !/^[A-Za-z0-9+/=]+$/.test(pdf)) throw new HttpError(400, 'ไฟล์ PDF ไม่ถูกต้องหรือใหญ่เกินไป');
  const content = Buffer.from(pdf, 'base64');
  if (content.subarray(0, 5).toString() !== '%PDF-') throw new HttpError(400, 'ไฟล์แนบต้องเป็น PDF');

  const label = docTitle(s).label;
  const subject = str(b.subject, 200) || `${label} ${s.doc_no}`;
  const text = str(b.message, 3000);
  const filename = (str(b.filename, 80) || s.doc_no.replace('/', '-') + '.pdf').replace(/[\/:*?"<>|]+/g, '-');

  await sendMail({
    to, cc: cc.length ? cc : undefined, subject, text,
    replyTo: user.email,
    attachment: { filename: filename.endsWith('.pdf') ? filename : filename + '.pdf', content, contentType: 'application/pdf' },
  });
  await logAction(user, 'doc_email', { entity: 'sale', id, summary: `ส่ง${label} ${s.doc_no} ทางอีเมลถึง ${[...to, ...cc].join(', ')}` });
  return json({ ok: true });
});
