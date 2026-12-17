// ใบเสร็จรับเงิน A4 (แบบฟอร์มเดียวกับใบกำกับภาษี)
import { baht, bahtText } from '@/lib/format';
import { fmtTaxId, slashDate } from '@/lib/docs';
import { SITE } from '@/lib/site';

const ROWS = 12; // เติมบรรทัดว่างให้ขอบล่าง เผื่อขอบกันล้นหน้า A4 (เท่าใบเสนอราคา)
const branchText = (b) => (b ? (/^\d+$/.test(b) ? 'สาขาที่ ' + b : b) : '');
const Box = ({ on }) => <span className="rc-box">{on ? '✓' : ''}</span>;

export default function ReceiptSheet({ r, copy }) {
  const blank = Math.max(0, ROWS - r.items.length);
  const wht = Number(r.wht);
  return (
    <article className={'doc' + (r.status === 'void' ? ' is-void' : '')}>
      <header className="doc-head">
        <img className="doc-logo" src="/logo.png" alt="" />
        <div className="doc-co">
          <b>{SITE.legalTh}</b>
          <div>{SITE.addressShort}</div>
          <div>โทร {SITE.phone} &nbsp; อีเมล {SITE.email}</div>
          <div>สาขา (Branch) {SITE.branch} &nbsp; เลขผู้เสียภาษีอากร(TAX ID) {SITE.taxId}</div>
        </div>
        <div className="doc-title">
          {copy && <span className="doc-copy">{copy}</span>}
          <div>ใบเสร็จรับเงิน</div>
          <div>RECEIPT</div>
        </div>
      </header>

      <table className="doc-info">
        <tbody>
          <tr>
            <th>ได้รับเงินจาก/Received From</th><td className="cust">{r.cust_name}</td>
            <th>เลขที่/Receipt No.</th><td className="v">{r.doc_no}</td>
          </tr>
          <tr>
            <th rowSpan={2} className="top">ที่อยู่/Address</th>
            <td rowSpan={2} className="top addr">
              <div>{r.cust_address}</div>
              <div className="addr-foot">
                <span>{branchText(r.cust_branch)}</span>
                {r.cust_tax_id && <span>Tax ID {fmtTaxId(r.cust_tax_id)}</span>}
              </div>
            </td>
            <th>วันที่/Date</th><td className="v">{slashDate(r.doc_date)}</td>
          </tr>
          <tr><th>&nbsp;</th><td className="v" /></tr>
        </tbody>
      </table>

      <table className="doc-items">
        <thead>
          <tr>
            <th className="c no">ลำดับ</th>
            <th>รายการ / ชำระค่าสินค้าตาม</th>
            <th className="c">วันที่เอกสาร</th>
            <th className="r">ยอดตามเอกสาร</th>
            <th className="r">จำนวนเงินที่ชำระ</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((it, i) => (
            <tr key={it.id}>
              <td className="c">{i + 1}</td>
              <td>{Number(it.vat_rate) > 0 ? 'ใบกำกับภาษี' : 'ใบส่งของ/ใบแจ้งหนี้'} เลขที่ {it.doc_no}</td>
              <td className="c">{slashDate(it.doc_date)}</td>
              <td className="r">{baht(it.total)}</td>
              <td className="r">{baht(it.amount)}</td>
            </tr>
          ))}
          {Array.from({ length: blank }).map((_, i) => (
            <tr key={'b' + i} className="blank">{Array.from({ length: 5 }).map((__, j) => <td key={j}>&nbsp;</td>)}</tr>
          ))}
        </tbody>
      </table>

      <table className="doc-sum">
        <tbody>
          <tr>
            <td className="words">{bahtText(r.amount)}</td>
            <th>รวมเงิน / Total</th><td className="v">{baht(r.amount)}</td>
          </tr>
          <tr>
            <td rowSpan={2} className="remarks"><b>หมายเหตุ / Remarks</b><div>{r.note}</div></td>
            <th>หัก ณ ที่จ่าย / W/H Tax {wht > 0 && <span className="rate">{Number(r.wht_pct)}%</span>}</th><td className="v">{baht(r.wht)}</td>
          </tr>
          <tr className="grand"><th>รับเงินสุทธิ / Net Received</th><td className="v">{baht(r.received)}</td></tr>
        </tbody>
      </table>

      <div className="rc-pay">
        <b>ชำระโดย / Payment by</b>
        <div><Box on={r.method === 'cash'} /> เงินสด / Cash</div>
        <div><Box on={r.method === 'transfer'} /> โอนเงิน / Transfer &nbsp; ธนาคาร {r.method === 'transfer' && r.bank ? <u>{r.bank}</u> : '....................................'}</div>
        <div>
          <Box on={r.method === 'cheque'} /> เช็ค / Cheque &nbsp; ธนาคาร {r.method === 'cheque' && r.bank ? <u>{r.bank}</u> : '....................'}
          &nbsp; เลขที่ {r.method === 'cheque' ? <u>{r.cheque_no}</u> : '..............'}
          &nbsp; ลงวันที่ {r.method === 'cheque' && r.cheque_date ? <u>{slashDate(r.cheque_date)}</u> : '..............'}
        </div>
        {r.method === 'cheque' && <small>การชำระด้วยเช็คจะสมบูรณ์เมื่อเช็คผ่านบัญชีของบริษัทเรียบร้อยแล้ว</small>}
      </div>

      <table className="doc-sign">
        <tbody>
          <tr>
            <td>
              <div>ผู้จ่ายเงิน / Payer</div>
              <small>{r.cust_name}</small>
              <div className="sign-line" />
              <div className="sign-name">( ........................................................ )</div>
              <div className="sign-date">วันที่ / Date ......../......../........</div>
            </td>
            <td>
              <div>ผู้รับเงิน / Collector</div>
              <small>{SITE.legalTh}</small>
              <div className="sign-line" />
              <div className="sign-name">( ........................................................ )</div>
              <div className="sign-date">วันที่ / Date {slashDate(r.doc_date)}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
