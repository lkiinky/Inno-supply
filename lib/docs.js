// ประเภทเอกสาร (ใช้ได้ทั้ง server และ browser)
export const DOC_TYPES = {
  quote: { label: 'ใบเสนอราคา', en: 'QUOTATION', prefix: 'QH', noLabel: 'เลขที่/Quotation No.', cutsStock: false },
  invoice: { label: 'ใบกำกับภาษี', en: 'TAX INVOICE', prefix: 'IV', noLabel: 'เลขที่/Invoice No.', cutsStock: true },
};

export const docType = (t) => (DOC_TYPES[t] ? t : 'invoice');

// ชื่อเอกสารบนหัวกระดาษ (ไม่คิด VAT = ไม่ใช่ใบกำกับภาษี)
export function docTitle(s) {
  if (s.doc_type === 'quote') return DOC_TYPES.quote;
  // ใบกำกับที่มี VAT = ใบส่งสินค้า/ใบกำกับภาษี (ชื่อตามแบบฟอร์มเดิมของบริษัท)
  if (Number(s.vat_rate) > 0) return { ...DOC_TYPES.invoice, label: 'ใบส่งสินค้า/ใบกำกับภาษี', en: 'DELIVERY ORDER/TAX INVOICE' };
  return { ...DOC_TYPES.invoice, label: 'ใบส่งของ / ใบแจ้งหนี้', en: 'DELIVERY NOTE / INVOICE' };
}

// เลขที่แบบฟอร์มบริษัท: QH69/05003 = ใบเสนอราคา ปี 2569 เดือน 05 ลำดับ 003
// ใบกำกับที่ไม่คิด VAT (ใบส่งของ/ใบแจ้งหนี้) ใช้ชุด DN แยก เลขใบกำกับภาษี (IV) จะได้เรียงไม่ขาดช่วง
export const NON_VAT_PREFIX = 'DN';
export function docKey(type, isoDate, vatRate = 7) {
  const [y, m] = isoDate.split('-').map(Number);
  const prefix = type === 'invoice' && Number(vatRate) === 0 ? NON_VAT_PREFIX : DOC_TYPES[type].prefix;
  return prefix + String((y + 543) % 100).padStart(2, '0') + String(m).padStart(2, '0');
}
export function docNo(key, seq) {
  return key.slice(0, 4) + '/' + key.slice(4) + String(seq).padStart(3, '0');
}

// 0105500000001 -> 0-1055-00000-00-1
export function fmtTaxId(t) {
  const d = String(t || '').replace(/\D/g, '');
  return d.length === 13 ? `${d[0]}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d[12]}` : t || '';
}

// วันครบกำหนดชำระจากเงื่อนไข เช่น '45 วัน' -> วันที่ + 45, 'เงินสด' -> วันเดียวกัน
export function dueDate(isoDate, term) {
  if (!isoDate || !term) return null;
  if (/สด|cash/i.test(term)) return isoDate.slice(0, 10);
  const m = String(term).match(/(\d+)\s*(วัน|day)/i);
  if (!m) return null;
  const d = new Date(isoDate.slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + Number(m[1]));
  return d.toISOString().slice(0, 10);
}

// ใบเสนอราคายืนราคาถึงวันไหน (จาก "กำหนดยืนราคา" เช่น 7 วัน) — null = ไม่ได้กำหนด
export const priceValidUntil = (s) => (s?.doc_type === 'quote' ? dueDate(s.doc_date, s.price_valid) : null);

// วันที่แบบฟอร์ม: 25/5/2569
export function slashDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${d}/${m}/${y + 543}`;
}
