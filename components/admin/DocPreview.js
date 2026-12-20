'use client';
// แสดงเอกสาร A4 (ใบเสนอราคา/ใบกำกับ/ใบเสร็จ/ใบ Cer)
// - จอกว้าง: แสดงตรง ๆ ในหน้า
// - จอแคบ (มือถือ): แสดงเป็น "ภาพของหน้า A4" แบบเดียวกับใน PDF — Safari บน iPhone แตะต้องไม่ได้
//   (Safari ขยายตัวหนังสือในย่อหน้าเองเมื่อเนื้อหากว้างกว่าจอ ทำให้หน้าตาเพี้ยน)
//   เอกสารจริงวางในกรอบ iframe กว้างเท่า A4 ที่ซ่อนไว้ ใช้สร้างภาพ / ทำ PDF / พิมพ์
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const A4_PX = 800; // 210mm + ขอบ
// A4 (210mm ≈ 794px) + ระยะขอบ .wrap (ซ้าย-ขวารวม 40px) = 834px — จอแคบกว่านี้เอกสารล้นคอลัมน์ จึงสลับไปโหมดภาพ (จัดกลางเสมอ)
const NARROW = '(max-width: 833px)';
let fontCSS = null; // Promise ของ CSS ฟอนต์ที่ฝังในภาพ (ทำครั้งเดียวต่อการเปิดหน้าเว็บ)

// เก็บเฉพาะภาพของหน้าใน iframe ที่ยังมี observer เฝ้าการแก้ไขอยู่
const previews = new WeakMap();

export async function pageRenderer(page) {
  const [{ toJpeg, getFontEmbedCSS }] = await Promise.all([
    import('html-to-image'), page.ownerDocument.fonts?.ready,
  ]);
  fontCSS ||= getFontEmbedCSS(page).catch(() => { fontCSS = null; return undefined; });
  const fontEmbedCSS = await fontCSS;
  return (el) => previews.get(el) ?? toJpeg(el, {
    quality: 0.9, pixelRatio: 2, backgroundColor: '#ffffff', fontEmbedCSS,
    style: { margin: '0', border: '0', boxShadow: 'none' },
  });
}

function Framed({ id, children }) {
  const frame = useRef(null);
  const [root, setRoot] = useState(null);
  const [height, setHeight] = useState(1200);
  const [imgs, setImgs] = useState(null); // ภาพแต่ละหน้า (data URL)
  const [failed, setFailed] = useState(false);

  // สร้างเอกสารในกรอบ: คัดลอก CSS + ฟอนต์จากหน้าหลัก
  useEffect(() => {
    const doc = frame.current.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${A4_PX}"></head><body></body></html>`);
    doc.close();
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => doc.head.appendChild(n.cloneNode(true)));
    doc.documentElement.className = document.documentElement.className;
    doc.documentElement.style.cssText = '-webkit-text-size-adjust:none;text-size-adjust:none';
    doc.body.style.cssText = 'margin:0;background:#fff';
    const r = doc.createElement('div');
    r.className = 'doc-frame';
    doc.body.appendChild(r);
    setRoot(r);
  }, []);

  // ทำภาพทุกหน้าใหม่เมื่อเนื้อหาเปลี่ยน (รอให้พิมพ์/โหลดเสร็จก่อนนิดหนึ่ง)
  useEffect(() => {
    if (!root) return;
    let timer;
    let revision = 0;
    let cached = [];
    const invalidate = () => {
      revision++;
      clearTimeout(timer);
      cached.forEach((el) => previews.delete(el));
      cached = [];
    };
    const render = async () => {
      const version = revision;
      const pages = [...root.querySelectorAll('.doc')];
      setHeight(root.scrollHeight || 1200);
      if (!pages.length) return;
      try {
        const capture = await pageRenderer(pages[0]);
        const out = [];
        for (const el of pages) {
          if (version !== revision) return;
          const image = await capture(el);
          if (version !== revision) return;
          previews.set(el, image);
          cached.push(el);
          out.push(image);
        }
        setImgs(out);
        setFailed(false);
      } catch (e) {
        console.error('doc preview', e);
        if (version === revision) setFailed(true);
      }
    };
    const later = () => { invalidate(); timer = setTimeout(render, 350); };
    const mo = new MutationObserver(later);
    mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });
    later();
    return () => { invalidate(); mo.disconnect(); };
  }, [root]);

  return (
    <div id={id} className="doc-framed">
      {/* เอกสารจริง (ซ่อน) — ถ้าทำภาพไม่สำเร็จ แสดงกรอบนี้แทน */}
      <div className={failed ? 'doc-frame-fallback' : 'doc-frame-hidden'} aria-hidden={!failed}>
        <iframe ref={frame} title="เอกสาร" scrolling="no" tabIndex={-1} style={{ width: A4_PX, height, border: 0, display: 'block' }} />
      </div>
      {root && createPortal(children, root)}
      {!failed && (imgs
        ? imgs.map((src, i) => <img key={i} className="doc-img" src={src} alt={`เอกสาร หน้า ${i + 1}`} />)
        : <div className="empty">กำลังเตรียมเอกสาร…</div>)}
    </div>
  );
}

export default function DocPreview({ id, children }) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return narrow
    ? <Framed id={id}>{children}</Framed>
    : <div className="doc-wrap" id={id}>{children}</div>;
}

// พิมพ์: บนมือถือพิมพ์เฉพาะเอกสารในกรอบ (ขนาด A4 จริง)
export function printDoc(id) {
  const f = document.getElementById(id)?.querySelector('iframe');
  if (f?.contentWindow) f.contentWindow.print();
  else window.print();
}

// หาเอกสาร .doc ในพื้นที่แสดง (รวมในกรอบบนมือถือ)
export function docPages(container) {
  const f = container?.querySelector('iframe');
  const root = f?.contentDocument || container;
  return root ? [...root.querySelectorAll('.doc')] : [];
}
