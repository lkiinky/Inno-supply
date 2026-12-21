// รายงานภาษีขาย (แบบฟอร์มแนบ ภ.พ.30) — พิมพ์ A4 แบ่งหน้าอัตโนมัติ
import { baht } from '@/lib/format';
import { slashDate, fmtTaxId } from '@/lib/docs';
import { SITE } from '@/lib/site';

const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const ROWS_PER_PAGE = 24;
const pad5 = (n) => String(n).padStart(5, '0');

// แยกสถานประกอบการผู้ซื้อเป็น สำนักงานใหญ่ / สาขาที่
function branchCells(b) {
  const s = String(b || '').trim();
  const digits = s.replace(/\D/g, '');
  if (digits && !/^0+$/.test(digits)) return { hq: '', branch: pad5(Number(digits)) };
  return { hq: '00000', branch: '' }; // ว่าง / สำนักงานใหญ่ / 0 ล้วน
}

export default function TaxReportSheet({ month, rows = [] }) {
  const [y, m] = String(month).split('-').map(Number);
  const be = y + 543;
  const monthName = TH_MONTHS[m - 1] || '';

  const data = rows.map((r, i) => {
    const v = r.status === 'void';
    return {
      no: i + 1,
      date: slashDate(r.doc_date),
      docNo: r.doc_no,
      name: (r.cust_name || '') + (v ? ' (ยกเลิก)' : ''),
      taxId: fmtTaxId(r.cust_tax_id),
      ...branchCells(r.cust_branch),
      subtotal: v ? 0 : Number(r.subtotal || 0),
      vat: v ? 0 : Number(r.vat || 0),
    };
  });
  const sumSub = data.reduce((a, r) => a + r.subtotal, 0);
  const sumVat = data.reduce((a, r) => a + r.vat, 0);

  const pages = [];
  for (let i = 0; i < Math.max(data.length, 1); i += ROWS_PER_PAGE) pages.push(data.slice(i, i + ROWS_PER_PAGE));

  return pages.map((pageRows, pi) => {
    const last = pi === pages.length - 1;
    const blanks = Math.max(0, ROWS_PER_PAGE - pageRows.length);
    return (
      <article className="doc taxrep" key={pi}>
        <header className="tr-head">
          <div className="tr-topline">
            <span className="tr-title">รายงานภาษีขาย</span>
            <span className="tr-page">หน้าที่ {pi + 1} / {pages.length}</span>
          </div>
          <div className="tr-period">เดือนภาษี <b>{monthName}</b> &nbsp; ปีภาษี <b>{be}</b></div>
          <div className="tr-id">ชื่อผู้ประกอบการ&nbsp;&nbsp;<b>{SITE.legalTh}</b></div>
          <div className="tr-id">ชื่อสถานประกอบการ&nbsp;&nbsp;<b>{SITE.legalTh}</b></div>
          <div className="tr-id">เลขประจำตัวผู้เสียภาษี&nbsp;<b>{SITE.taxId}</b> &nbsp;&nbsp;☑ สำนักงานใหญ่ &nbsp;&nbsp;☐ สาขาที่ 00000</div>
        </header>

        <table className="tr-tbl">
          <colgroup>
            <col style={{ width: '5%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} className="c no">ลำดับ</th>
              <th colSpan={2} className="c">ใบกำกับภาษี</th>
              <th rowSpan={2} className="c">ชื่อผู้ซื้อสินค้า/<br />ผู้รับบริการ</th>
              <th rowSpan={2} className="c">เลขประจำตัวผู้เสียภาษีอากร<br />ผู้ซื้อสินค้า/ผู้ให้บริการ</th>
              <th colSpan={2} className="c">สถานประกอบการ</th>
              <th rowSpan={2} className="c">มูลค่าสินค้า<br />หรือบริการ</th>
              <th rowSpan={2} className="c">จำนวนเงินภาษี<br />มูลค่าเพิ่ม</th>
            </tr>
            <tr>
              <th className="c">วัน เดือน ปี</th>
              <th className="c">เลขที่</th>
              <th className="c">สำนักงานใหญ่</th>
              <th className="c">สาขาที่</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr key={r.no}>
                <td className="c">{r.no}</td>
                <td className="c nowrap">{r.date}</td>
                <td className="c nowrap">{r.docNo}</td>
                <td className="name">{r.name}</td>
                <td className="c nowrap">{r.taxId}</td>
                <td className="c">{r.hq}</td>
                <td className="c">{r.branch}</td>
                <td className="r">{baht(r.subtotal)}</td>
                <td className="r">{baht(r.vat)}</td>
              </tr>
            ))}
            {Array.from({ length: blanks }).map((_, i) => (
              <tr className="blank" key={'b' + i}>
                <td className="c">&nbsp;</td><td /><td /><td /><td /><td /><td /><td /><td />
              </tr>
            ))}
          </tbody>
          {last && (
            <tfoot>
              <tr className="tr-sum">
                <td colSpan={7} className="c">รวม</td>
                <td className="r">{baht(sumSub)}</td>
                <td className="r">{baht(sumVat)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </article>
    );
  });
}
