// ใบรับรองการอบ ISPM 15 (Certificate of Heat Treatment) — ออกคู่กับใบกำกับ แก้ชื่อลูกค้า/รายการได้
import { query, tx } from '@/lib/db';
import { str, HttpError, logAction } from '@/lib/auth';
import { todayISO } from '@/lib/format';
import { CERT } from '@/lib/site';
import { getCertSigner } from '@/lib/settings';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const CERT_NO = /^(\d{4})\/(\d{4,6})$/;
const START = 10001; // ใบแรกของปี ถ้ายังไม่เคยออกในระบบ

// เลขที่ถัดไปของปี (ค.ศ.) เช่น 2026/10031
export async function nextCertNo(year, q = query) {
  const [{ last }] = await q(
    `SELECT MAX(CAST(split_part(cert_no, '/', 2) AS INTEGER)) AS last FROM certificates WHERE cert_no LIKE $1`, [year + '/%']);
  return `${year}/${(last || START - 1) + 1}`;
}

// วันอบตั้งต้น = ก่อนวันที่ใบ Cer
export function defaultProcessDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - CERT.processDaysBefore);
  return d.toISOString().slice(0, 10);
}

// แปลงชนิดสินค้า (ไทย/อังกฤษ) -> ชื่ออังกฤษบนใบ Cer (เอกสารส่งออก ต้องเป็นอังกฤษล้วน)
const CERT_EN_TYPE = [
  [/พาเลท|pallet/i, 'WOODEN PALLET'],
  [/ลัง|crate/i, 'WOODEN CRATE'],
  [/แพ็?ก|แพค|packing/i, 'WOODEN PACKING'],
  [/บล็อก|block|ขาไม้|ขา/i, 'WOODEN BLOCK'],
];

// รายการในใบกำกับ -> อังกฤษ เช่น "WOODEN PALLET 80 x 120 cm. = 200 Pcs." (บรรทัดละรายการ)
export function describeLines(lines) {
  return lines.map((l) => {
    const name = String(l.name);
    const qty = Number(l.qty);
    const n = Number.isInteger(qty) ? String(qty) : qty.toFixed(2);
    const m = name.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)(?:\s*[x×*]\s*(\d+(?:\.\d+)?))?/i);
    const size = m ? [m[1], m[2], m[3]].filter(Boolean).join(' x ') : null;
    const unit = /มม|mm/i.test(name) ? 'mm.' : 'cm.'; // ขา/บล็อกเป็นมิลลิเมตร ที่เหลือเซนติเมตร
    // คำอังกฤษที่กรอกไว้ที่สินค้า (name_en) ใช้ก่อน ถ้าไม่มีจึงแปลงอัตโนมัติจากชนิด
    const en = String(l.name_en || '').trim();
    const type = en || CERT_EN_TYPE.find(([re]) => re.test(name))?.[1];
    if (type && size) return `${type} ${size} ${unit} = ${n} Pcs.`;
    if (type) return `${type} = ${n} Pcs.`;
    if (size) return `WOODEN PACKAGING ${size} ${unit} = ${n} Pcs.`;
    // ไม่มีขนาด/ชนิดชัด: คงชื่อเดิมไว้ (แก้เป็นอังกฤษในช่องรายการได้)
    return `${name} = ${n} Pcs.`;
  }).join('\n');
}

function clean(b) {
  const certDate = ISO.test(b.cert_date || '') ? b.cert_date : todayISO();
  if (certDate > todayISO()) throw new HttpError(400, 'วันที่ใบ Cer เป็นวันล่วงหน้าไม่ได้');
  const processDate = ISO.test(b.process_date || '') ? b.process_date : null;
  if (processDate && processDate > certDate) throw new HttpError(400, 'วันอบ (IPPC Standard Process) ต้องไม่หลังวันที่ใบ Cer');
  const shipperName = str(b.shipper_name, 200);
  if (!shipperName) throw new HttpError(400, 'กรุณาใส่ชื่อ Shipper (ภาษาอังกฤษ)');
  if (/[฀-๿]/.test(shipperName)) throw new HttpError(400, 'ชื่อ Shipper ต้องเป็นภาษาอังกฤษ');
  const shipperAddress = str(b.shipper_address, 400).replace(/\r/g, '') || null;
  const description = String(b.description || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 10).map((l) => l.slice(0, 200)).join('\n');
  if (!description) throw new HttpError(400, 'กรุณาใส่รายการพาเลท (Number and Description)');
  return { certDate, processDate, shipperName, shipperAddress, description };
}

// จำชื่อ/ที่อยู่ภาษาอังกฤษไว้ที่ลูกค้า ใช้ครั้งต่อไป
async function rememberEnglish(q, customerId, v) {
  if (customerId) await q('UPDATE customers SET name_en=$2, address_en=$3 WHERE id=$1', [customerId, v.shipperName, v.shipperAddress]);
}

export async function createCert(b, user) {
  const v = clean(b);
  // ใบ Cer ส่งมอบคู่กับใบกำกับเสมอ — ออกเดี่ยว ๆ ไม่ได้
  const saleId = Number(b.sale_id) || null;
  if (!saleId) throw new HttpError(400, 'ใบ Cer ต้องออกจากใบกำกับ — เลือกใบกำกับก่อน');
  // 1 ชนิดสินค้า = 1 ใบ Cer: แตกรายการตามบรรทัด ออกเป็นหลายใบ เลขรันต่อกัน (ผูกใบกำกับเดียวกัน)
  const lines = v.description.split('\n').map((l) => l.trim()).filter(Boolean);
  // ลายเซ็น/ชื่อผู้ลงนาม ณ ตอนออก (ตั้งที่ ตั้งค่า > ลายเซ็นใบ Cer)
  const signer = await getCertSigner();
  let customerId = null;
  const saved = await tx(async (q) => {
    {
      const [s] = await q('SELECT id, doc_type, status, customer_id FROM sales WHERE id=$1', [saleId]);
      if (!s || s.doc_type !== 'invoice') throw new HttpError(400, 'ไม่พบใบกำกับที่อ้างอิง');
      if (s.status !== 'active') throw new HttpError(409, 'ใบกำกับนี้ถูกยกเลิกแล้ว');
      customerId = s.customer_id || customerId;
    }
    const year = v.certDate.slice(0, 4);
    const manual = str(b.cert_no, 20); // เลขที่ระบุเอง (ถ้ามี) ใช้กับใบแรก แล้วรันต่อ
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      let certNo;
      if (i === 0 && manual) {
        const m = manual.match(CERT_NO);
        if (!m) throw new HttpError(400, 'เลขที่ใบ Cer ต้องเป็นแบบ 2026/10031');
        const [dup] = await q('SELECT 1 FROM certificates WHERE cert_no=$1', [manual]);
        if (dup) throw new HttpError(409, `เลขที่ ${manual} มีแล้ว — ใช้เลขถัดไป ${await nextCertNo(m[1], q)}`);
        certNo = manual;
      } else {
        certNo = await nextCertNo(year, q); // เห็นใบที่เพิ่ง insert ใน tx เดียวกัน จึงรันต่อถูก
      }
      const [c] = await q(
        `INSERT INTO certificates (cert_no, cert_date, process_date, sale_id, customer_id, shipper_name, shipper_address, description, created_by, created_by_name, signer_name, signature)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id, cert_no`,
        [certNo, v.certDate, v.processDate, saleId, customerId, v.shipperName, v.shipperAddress, lines[i], user?.id || null, user?.name || null, signer.name || null, signer.signature]);
      out.push(c);
    }
    await rememberEnglish(q, customerId, v);
    return out;
  });
  await logAction(user, 'cert_create', { entity: 'cert', id: saved[0].id, summary: `ใบ Cer ${saved.map((c) => c.cert_no).join(', ')} · ${v.shipperName} · ${lines.join(' / ')}` });
  // ใบแรกไว้ redirect เดิม + ส่งรายการทั้งหมด/จำนวนไปให้หน้าเว็บ
  return { id: saved[0].id, cert_no: saved[0].cert_no, count: saved.length, certs: saved };
}

export async function updateCert(id, b, user) {
  const v = clean(b);
  const signer = await getCertSigner();
  const c = await tx(async (q) => {
    const [cur] = await q('SELECT cert_no, status, customer_id FROM certificates WHERE id=$1 FOR UPDATE', [id]);
    if (!cur) throw new HttpError(404, 'ไม่พบใบ Cer');
    if (cur.status !== 'active') throw new HttpError(409, 'ใบ Cer นี้ถูกยกเลิกแล้ว');
    // ใบที่ออกก่อนตั้งลายเซ็น: ใส่ลายเซ็น/ชื่อผู้ลงนามปัจจุบันให้ตอนแก้ไข (ใบที่มีอยู่แล้วคงเดิม)
    await q(`UPDATE certificates SET cert_date=$2, process_date=$3, shipper_name=$4, shipper_address=$5, description=$6,
             signer_name=COALESCE(signer_name, $7), signature=COALESCE(signature, $8) WHERE id=$1`,
      [id, v.certDate, v.processDate, v.shipperName, v.shipperAddress, v.description, signer.name || null, signer.signature]);
    await rememberEnglish(q, cur.customer_id, v);
    return cur;
  });
  await logAction(user, 'cert_edit', { entity: 'cert', id, summary: `แก้ใบ Cer ${c.cert_no} · ${v.shipperName} · ${v.description.split('\n').join(' / ')}` });
  return { id, cert_no: c.cert_no };
}
