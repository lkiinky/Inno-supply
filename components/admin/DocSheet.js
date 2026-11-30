// เอกสารแบบฟอร์มบริษัท (ใบเสนอราคา / ใบกำกับภาษี) สำหรับดูและพิมพ์ A4
import { baht, bahtText } from '@/lib/format';
import { docTitle, fmtTaxId, slashDate } from '@/lib/docs';
import { SITE } from '@/lib/site';

const qty2 = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function DocSheet({ s, copy }) {
  const t = docTitle(s);
  const isQuote = s.doc_type === 'quote';
  const sub = Number(s.subtotal) + Number(s.discount || 0);
  const blank = Math.max(0, 12 - s.lines.length);
  const branchText = (b) => (b ? (/^\d+$/.test(b) ? 'สาขาที่ ' + b : b) : '');

  return (
    <article className={'doc' + (s.status === 'void' ? ' is-void' : '')}>
      <header className="doc-head">
        <img className="doc-logo" src="/logo.png" alt="" />
        <div className="doc-co">
          <b>{SITE.legalTh}</b>
          <div>{SITE.addressShort}</div>
          <div>โทร {SITE.phone} &nbsp; แฟ็กซ์ {SITE.fax}</div>
          <div>สาขา (Branch) {SITE.branch} &nbsp; เลขผู้เสียภาษีอากร(TAX ID) {SITE.taxId}</div>
        </div>
        <div className="doc-title">
          {copy && <span className="doc-copy">{copy}</span>}
          <div>{t.label}</div>
          <div>{t.en}</div>
        </div>
      </header>

      <table className="doc-info">
        <tbody>
          <tr>
            <th>เรื่อง/Subject</th><td>{s.subject || (isQuote ? 'ใบเสนอราคา' : '')}</td>
            <th>{t.noLabel}</th><td className="v">{s.doc_no}</td>
          </tr>
          <tr>
            <th>เรียน/Dear</th><td>{s.attention}</td>
            <th>วันที่/Date</th><td className="v">{slashDate(s.doc_date)}</td>
          </tr>
          <tr>
            <th>บริษัท/Company</th><td>{s.cust_name}</td>
            <th>{isQuote ? 'กำหนดยืนราคา/Stand Price Term' : 'อ้างอิง/Reference'}</th>
            <td className="v">{isQuote ? s.price_valid : s.ref?.doc_no || ''}</td>
          </tr>
          <tr>
            <th rowSpan={3} className="top">ที่อยู่/Address</th>
            <td rowSpan={3} className="top addr">
              <div>{s.cust_address}</div>
              <div className="addr-foot">
                <span>{branchText(s.cust_branch)}</span>
                {s.cust_tax_id && <span>Tax ID {fmtTaxId(s.cust_tax_id)}</span>}
              </div>
            </td>
            <th>เงื่อนไขการชำระเงิน/Payment Term</th><td className="v">{s.payment_term}</td>
          </tr>
          <tr><th>กำหนดส่งสินค้า/Delivery Date</th><td className="v">{s.delivery}</td></tr>
          <tr><th>พนักงานขาย/Sales</th><td className="v">{s.salesperson}</td></tr>
        </tbody>
      </table>

      <table className="doc-items">
        <thead>
          <tr>
            <th className="c">ลำดับที่<br /><small>No.</small></th>
            <th>รายการ<br /><small>Description</small></th>
            <th className="c">หน่วย<br /><small>Unit</small></th>
            <th className="r">จำนวน<br /><small>Quantity</small></th>
            <th className="r">ราคา / หน่วย<br /><small>Unit Price</small></th>
            <th className="r">ส่วนลด<br /><small>Discount</small></th>
            <th className="r">จำนวนเงิน<br /><small>Amount</small></th>
          </tr>
        </thead>
        <tbody>
          {s.lines.map((l, i) => (
            <tr key={l.id}>
              <td className="c">{i + 1}</td>
              <td>{l.name}</td>
              <td className="c">{l.unit}</td>
              <td className="r">{qty2(l.qty)}</td>
              <td className="r">{baht(l.unit_price)}</td>
              <td className="r">{Number(l.discount_pct || 0).toFixed(2)}%</td>
              <td className="r">{baht(l.amount)}</td>
            </tr>
          ))}
          {Array.from({ length: blank }).map((_, i) => <tr key={'b' + i} className="blank"><td colSpan={7}>&nbsp;</td></tr>)}
        </tbody>
      </table>

      <table className="doc-sum">
        <tbody>
          <tr>
            <td className="words">{bahtText(s.total)}</td>
            <th>รวมราคาสินค้า / Sub Total</th><td className="v">{baht(sub)}</td>
          </tr>
          <tr>
            <td rowSpan={4} className="remarks"><b>หมายเหตุ / Remarks</b><div>{s.note}</div></td>
            <th>ส่วนลด / Discount</th><td className="v">{baht(s.discount)}</td>
          </tr>
          <tr><th>จำนวนเงินหลังหักส่วนลด / Total</th><td className="v">{baht(s.subtotal)}</td></tr>
          <tr><th>ภาษี / V.A.T <span className="rate">{Number(s.vat_rate).toFixed(2)}%</span></th><td className="v">{baht(s.vat)}</td></tr>
          <tr className="grand"><th>จำนวนเงินรวม / Grand Total</th><td className="v">{baht(s.total)}</td></tr>
        </tbody>
      </table>

      <table className="doc-sign">
        <tbody>
          <tr>
            <td>
              <div>{isQuote ? 'กรุณาเซ็นยืนยันการตอบรับ' : 'ได้รับสินค้าตามรายการข้างต้นเรียบร้อยแล้ว'}</div>
              <small>{isQuote ? 'Please sign to confirm your approval' : 'Received in good order and condition'}</small>
              <div className="sign-line" />
              <div className="sign-date">วันที่ / Date ........................................</div>
            </td>
            <td>
              <div>{isQuote ? 'ผู้ออกใบเสนอราคา / Issued By:' : 'ผู้มีอำนาจลงนาม / Authorized Signature'}</div>
              <div className="sign-name">{s.salesperson}</div>
              <div className="sign-line" />
              <div className="sign-date">วันที่ / Date {slashDate(s.doc_date)}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
