// ใช้ได้ทั้งฝั่ง server และ browser

export const baht = (v) =>
  Number(v || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const num = (v) => Number(v || 0).toLocaleString('th-TH');

const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

// '2026-11-30' -> '30 พฤศจิกายน 2569'
export function thaiDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${d} ${TH_MONTHS[m - 1]} ${y + 543}`;
}

// '2026-11' -> 'พฤศจิกายน 2569'
export function thaiMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${TH_MONTHS[m - 1]} ${y + 543}`;
}

export function todayISO() {
  // วันที่ตามเวลาไทย
  return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
}

// จำนวนเงินเป็นตัวอักษรไทย เช่น 1234.50 -> "หนึ่งพันสองร้อยสามสิบสี่บาทห้าสิบสตางค์"
const DIGITS = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const POS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

function readInt(n) {
  if (n === 0) return '';
  if (n >= 1e6) {
    const hi = Math.floor(n / 1e6);
    const lo = n % 1e6;
    return readInt(hi) + 'ล้าน' + (lo === 1 ? 'เอ็ด' : readInt(lo));
  }
  const s = String(n);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const d = +s[i];
    const p = s.length - i - 1;
    if (d === 0) continue;
    if (p === 1 && d === 1) out += 'สิบ';
    else if (p === 1 && d === 2) out += 'ยี่สิบ';
    else if (p === 0 && d === 1 && s.length > 1) out += 'เอ็ด';
    else out += DIGITS[d] + POS[p];
  }
  return out;
}

export function bahtText(amount) {
  const satangTotal = Math.round(Number(amount || 0) * 100);
  const b = Math.floor(satangTotal / 100);
  const st = satangTotal % 100;
  if (b === 0 && st === 0) return 'ศูนย์บาทถ้วน';
  return (b ? readInt(b) + 'บาท' : '') + (st ? readInt(st) + 'สตางค์' : 'ถ้วน');
}

// วันเวลาแบบไทย สำหรับประวัติ/เข้าใช้ล่าสุด
export const when = (ts) => (ts ? new Date(ts).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }) : '—');
