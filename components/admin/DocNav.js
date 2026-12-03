'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// ปุ่มเลื่อนดูเอกสารใบก่อนหน้า (◀ เก่ากว่า/เลขน้อยกว่า) / ถัดไป (▶ ใหม่กว่า) + กดลูกศรซ้าย-ขวาบนคีย์บอร์ดได้
// nav = { older, newer } (id เอกสารข้างเคียงชนิดเดียวกัน) · base = '/admin/sales/' เป็นต้น
export default function DocNav({ nav, base }) {
  const router = useRouter();
  const older = nav?.older;
  const newer = nav?.newer;
  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.key === 'ArrowLeft' && older) router.push(base + older);
      else if (e.key === 'ArrowRight' && newer) router.push(base + newer);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [older, newer, base, router]);

  return (
    <span className="doc-nav no-print" aria-label="เลื่อนดูเอกสาร">
      <button type="button" className="doc-nav-btn" disabled={!older} onClick={() => older && router.push(base + older)} title="เอกสารก่อนหน้า (ลูกศรซ้าย ←)" aria-label="เอกสารก่อนหน้า">◀</button>
      <button type="button" className="doc-nav-btn" disabled={!newer} onClick={() => newer && router.push(base + newer)} title="เอกสารถัดไป (ลูกศรขวา →)" aria-label="เอกสารถัดไป">▶</button>
    </span>
  );
}
