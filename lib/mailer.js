// ส่งอีเมลจากหลังบ้าน (แนบ PDF) ผ่าน SMTP — ตั้งค่าใน Vercel:
//   SMTP_USER  อีเมลที่ใช้ส่ง เช่น innosupply2010@gmail.com
//   SMTP_PASS  App Password ของ Gmail (16 ตัว — ไม่ใช่รหัสผ่านปกติ)
//   SMTP_HOST / SMTP_PORT  (ไม่บังคับ) ค่าเริ่มต้น smtp.gmail.com / 465
import nodemailer from 'nodemailer';
import { HttpError } from '@/lib/auth';
import { SITE } from '@/lib/site';

export const mailReady = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

let transport;
function transporter() {
  if (!mailReady()) throw new HttpError(500, 'ยังไม่ได้ตั้งค่าอีเมลสำหรับส่ง (SMTP_USER / SMTP_PASS ใน Vercel) — ดูขั้นตอนใน ADMIN-SETUP.md');
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendMail({ to, cc, subject, text, replyTo, attachment }) {
  try {
    const info = await transporter().sendMail({
      from: { name: SITE.legalTh, address: process.env.SMTP_USER },
      to, cc, subject, text, replyTo,
      attachments: attachment ? [attachment] : [],
    });
    return info.messageId;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error('sendMail', e);
    if (e.code === 'EAUTH') throw new HttpError(502, 'เข้าสู่ระบบอีเมลไม่ได้ — ตรวจ SMTP_USER / SMTP_PASS (ต้องเป็น App Password)');
    throw new HttpError(502, 'ส่งอีเมลไม่สำเร็จ ลองใหม่อีกครั้ง');
  }
}
