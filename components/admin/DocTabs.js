'use client';
// แท็บเอกสารขาย เรียงตามลำดับงานจริง:
// ใบเสนอราคา → ใบกำกับภาษี → ใบ Cer → ใบเสร็จ (ท้ายสุด เพราะส่งมอบ→รับเงิน อาจนานเพราะเครดิต)
// PO ยุบเข้าหน้าใบเสนอราคาแล้ว (ปุ่ม "เปิด PO / ค้างส่ง") เพราะเป็นข้อมูลชุดเดียวกัน
import Link from 'next/link';
import Icon from './Icon';

export const DOC_TABS = [
  { key: 'quote', label: 'ใบเสนอราคา', icon: 'doc', href: '/admin/sales' },
  { key: 'invoice', label: 'ใบกำกับภาษี', icon: 'doc', href: '/admin/sales?type=invoice' },
  { key: 'cert', label: 'ใบ Cer', icon: 'cert', href: '/admin/certs' },
  { key: 'billing', label: 'ใบวางบิล', icon: 'doc', href: '/admin/receipts/billing' },
  { key: 'receipt', label: 'ใบเสร็จ', icon: 'receipt', href: '/admin/receipts' },
];

// onPick (ไม่บังคับ) = สลับใบเสนอราคา/ใบกำกับในหน้าเดียวกันโดยไม่โหลดหน้าใหม่
export default function DocTabs({ current, onPick }) {
  return (
    <nav className="doc-tabs" aria-label="ประเภทเอกสารขาย">
      {DOC_TABS.map((t, i) => {
        const on = t.key === current;
        const inner = <><span className="doc-tabs-step">{i + 1}</span><Icon name={t.icon} /><span>{t.label}</span></>;
        return onPick && (t.key === 'quote' || t.key === 'invoice')
          ? <button key={t.key} type="button" className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => onPick(t.key)}>{inner}</button>
          : <Link key={t.key} href={t.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>{inner}</Link>;
      })}
    </nav>
  );
}
