import { query } from '@/lib/db';
import { adminRoute, json, HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';

export const dynamic = 'force-dynamic';

function range(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new HttpError(400, 'เดือนไม่ถูกต้อง');
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`];
}

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
// บังคับให้ Excel อ่านเป็นข้อความ (เลขภาษี 13 หลักจะได้ไม่กลายเป็น 1.07E+11 และไม่ตัดเลข 0 หน้า)
const csvText = (v) => (v == null || v === '' ? '' : '="' + String(v).replace(/"/g, '""') + '"');

// สรุปรายเดือน ?month=YYYY-MM  (&format=csv = รายงานภาษีขาย สำหรับเปิดใน Excel — เฉพาะใบกำกับภาษีที่มี VAT ไม่รวมใบส่งของ DN)
export const GET = adminRoute(async (req) => {
  const sp = new URL(req.url).searchParams;
  const ym = sp.get('month') || todayISO().slice(0, 7);
  const [from, to] = range(ym);

  if (sp.get('format') === 'csv') {
    const rows = await query(
      `SELECT doc_date, doc_no, cust_name, cust_tax_id, cust_branch, subtotal, vat, total, salesperson, status, void_reason
         FROM sales WHERE doc_type='invoice' AND vat_rate > 0 AND doc_date >= $1 AND doc_date < $2 ORDER BY doc_no`, [from, to]);
    const head = ['ลำดับ', 'วันที่', 'เลขที่ใบกำกับภาษี', 'ชื่อผู้ซื้อ', 'เลขประจำตัวผู้เสียภาษี', 'สาขา',
      'มูลค่าสินค้า', 'ภาษีมูลค่าเพิ่ม', 'รวม', 'พนักงานขาย', 'สถานะ'];
    const lines = rows.map((r, i) => {
      const v = r.status === 'void';
      return [i + 1, r.doc_date, r.doc_no, r.cust_name, csvText(r.cust_tax_id), r.cust_branch,
        v ? 0 : r.subtotal, v ? 0 : r.vat, v ? 0 : r.total, r.salesperson,
        v ? 'ยกเลิก: ' + (r.void_reason || '') : 'ปกติ'].map(csvCell).join(',');
    });
    // BOM ให้ Excel อ่านภาษาไทยถูก
    return new Response('﻿' + [head.join(','), ...lines].join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="sales-tax-report-${ym}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const ACTIVE = `doc_type='invoice' AND doc_date >= $1 AND doc_date < $2 AND status='active'`;
  const [totals] = await query(
    `SELECT COUNT(*)::int AS count, COALESCE(SUM(subtotal),0) AS subtotal, COALESCE(SUM(vat),0) AS vat,
            COALESCE(SUM(total),0) AS total,
            (SELECT COUNT(*)::int FROM sales WHERE doc_type='invoice' AND doc_date >= $1 AND doc_date < $2 AND status='void') AS voided
       FROM sales WHERE ${ACTIVE}`, [from, to]);
  const byCustomer = await query(
    `SELECT cust_name AS name, cust_tax_id AS tax_id, COUNT(*)::int AS count, SUM(total) AS total
       FROM sales WHERE ${ACTIVE} GROUP BY cust_name, cust_tax_id ORDER BY SUM(total) DESC`, [from, to]);
  const bySeller = await query(
    `SELECT COALESCE(NULLIF(salesperson,''),'(ไม่ระบุ)') AS name, COUNT(*)::int AS count, SUM(total) AS total
       FROM sales WHERE ${ACTIVE} GROUP BY 1 ORDER BY SUM(total) DESC`, [from, to]);
  const byItem = await query(
    `SELECT si.name, si.unit, SUM(si.qty) AS qty, SUM(si.amount) AS amount
       FROM sale_items si JOIN sales s ON s.id = si.sale_id
      WHERE s.doc_type='invoice' AND s.doc_date >= $1 AND s.doc_date < $2 AND s.status='active'
      GROUP BY si.name, si.unit ORDER BY SUM(si.amount) DESC`, [from, to]);
  // รายการใบกำกับภาษีสำหรับพิมพ์ "รายงานภาษีขาย" (เฉพาะใบกำกับที่มี VAT · รวมใบยกเลิกไว้เพื่อคงลำดับเลขที่)
  const invoices = await query(
    `SELECT doc_date, doc_no, cust_name, cust_tax_id, cust_branch, subtotal, vat, status
       FROM sales WHERE doc_type='invoice' AND vat_rate > 0 AND doc_date >= $1 AND doc_date < $2 ORDER BY doc_no`, [from, to]);
  return json({ month: ym, totals, byCustomer, bySeller, byItem, invoices });
});
