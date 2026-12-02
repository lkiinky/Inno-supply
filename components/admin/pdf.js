// ทำไฟล์ PDF จากเอกสารที่แสดงบนหน้าจอ (หน้าละ 1 แผ่น A4) — หน้าตาเหมือนตอนพิมพ์
// โหลดไลบรารีตอนกดเท่านั้น ไม่ทำให้หน้าเว็บช้า
import { docPages } from './DocPreview';

export async function docToPdf(container, filename) {
  const pages = docPages(container); // รวมเอกสารที่อยู่ในกรอบบนมือถือ
  if (!pages.length) throw new Error('ไม่พบเอกสารบนหน้าจอ');
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  if (document.fonts?.ready) await document.fonts.ready;
  // บนมือถือเอกสารถูกย่อให้พอดีจอ — คืนขนาดจริงก่อนทำ PDF แล้วค่อยย่อกลับ
  const saved = container.style.cssText;
  container.style.cssText = '';
  try {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (const [i, el] of pages.entries()) {
      const img = await toJpeg(el, {
        quality: 0.9,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        // ตัดเงา/ขอบของกรอบบนจอ ให้เหมือนกระดาษ
        style: { margin: '0', border: '0', boxShadow: 'none' },
      });
      if (i > 0) pdf.addPage();
      pdf.addImage(img, 'JPEG', 0, 0, 210, 297);
    }
    const name = filename.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf';
    return new File([pdf.output('blob')], name, { type: 'application/pdf' });
  } finally {
    container.style.cssText = saved;
  }
}

export function downloadBlob(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// แชร์ไฟล์ผ่านหน้าต่างแชร์ของเครื่อง (มือถือ/Windows) -> เลือก LINE ได้  ·  คืน false ถ้าเครื่องไม่รองรับ
export async function shareFile(file, text) {
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title: file.name, text });
  } catch (e) {
    if (e.name !== 'AbortError') throw e; // ผู้ใช้กดยกเลิกเอง = ไม่ใช่ error
  }
  return true;
}

export const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(new Error('อ่านไฟล์ PDF ไม่สำเร็จ'));
  r.readAsDataURL(file);
});
