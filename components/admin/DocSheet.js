// เอกสารแบบฟอร์มบริษัท (ใบเสนอราคา / ใบกำกับภาษี) สำหรับดูและพิมพ์ A4
import { baht, bahtText, num } from '@/lib/format';
import { docTitle, dueDate, fmtTaxId, slashDate } from '@/lib/docs';
import { SITE } from '@/lib/site';

// จำนวนบรรทัดต่อหน้า A4: หน้าสุดท้ายมีสรุปยอด+ช่องเซ็น จึงได้น้อยกว่าหน้าที่ต่อเนื่อง
const ROWS_LAST = 13;
const ROWS_CONT = 23;

// ใบเสนอราคาแบบราคาต่อหน่วยไม่มีกล่องสรุปยอด หน้าสุดท้ายจึงใส่ได้มากกว่า
const rowsLast = (s) => (s.unit_only ? ROWS_LAST + 6 : ROWS_LAST);

function paginate(lines, last) {
  const pages = [];
  let rest = lines.map((l, i) => ({ ...l, no: i + 1 }));
  while (rest.length > last) {
    const take = Math.min(ROWS_CONT, rest.length - 1); // เหลืออย่างน้อย 1 บรรทัดไว้หน้าสุดท้าย
    pages.push(rest.slice(0, take));
    rest = rest.slice(take);
  }
  pages.push(rest);
  return pages;
}

export default function DocSheet({ s, copy }) {
  const pages = paginate(s.lines, rowsLast(s));
  return pages.map((rows, i) => (
    <Page key={i} s={s} copy={copy} rows={rows} page={i + 1} total={pages.length} />
  ));
}

function Page({ s, copy, rows, page, total }) {
  const t = docTitle(s);
  const isQuote = s.doc_type === 'quote';
  const unitOnly = isQuote && s.unit_only;
  const last = page === total;
  const sub = Number(s.subtotal) + Number(s.discount || 0);
  // เติมบรรทัดว่างให้ตารางยาวเต็มหน้า A4 (เหมือนแบบฟอร์มกระดาษ)
  const blank = Math.max(0, (last ? rowsLast(s) : ROWS_CONT) - rows.length);
  const hasDisc = s.lines.some((l) => Number(l.discount_pct) > 0);
  const branchText = (b) => (b ? (/^\d+$/.test(b) ? 'สาขาที่ ' + b : b) : '');
  const due = dueDate(s.doc_date, s.payment_term);
  const addr = (
    <>
      <div>{s.cust_address}</div>
      <div className="addr-foot">
        <span>{branchText(s.cust_branch)}</span>
        {s.cust_tax_id && <span>Tax ID {fmtTaxId(s.cust_tax_id)}</span>}
      </div>
    </>
  );

  return (
    <article className={'doc' + (s.status === 'void' ? ' is-void' : '')}>
      <header className="doc-head">
        <img className="doc-logo" src="/logo.png" alt="" />
        <div className="doc-co">
          <b>{SITE.legalTh}</b>
          <div>{SITE.addressShort}</div>
          <div>โทร {SITE.phone}{s.sales_phone ? <> &nbsp; ฝ่ายขาย {s.sales_phone}</> : null} &nbsp; อีเมล {SITE.email}</div>
          <div>สาขา (Branch) {SITE.branch} &nbsp; เลขผู้เสียภาษีอากร(TAX ID) {SITE.taxId}</div>
        </div>
        <div className="doc-title">
          {copy && <span className="doc-copy">{copy}</span>}
          <div>{t.label}</div>
          <div>{t.en}</div>
          {total > 1 && <div className="doc-page">หน้า {page}/{total}</div>}
        </div>
      </header>

      {isQuote ? (
        <table className="doc-info">
          <tbody>
            <tr>
              <th>เรื่อง/Subject</th><td>{s.subject || 'ใบเสนอราคา'}</td>
              <th>{t.noLabel}</th><td className="v">{s.doc_no}</td>
            </tr>
            <tr>
              <th>เรียน/Dear</th><td>{s.attention}</td>
              <th>วันที่/Date</th><td className="v">{slashDate(s.doc_date)}</td>
            </tr>
            <tr>
              <th>บริษัท/Company</th><td>{s.cust_name}</td>
              <th>กำหนดยืนราคา/Stand Price Term</th><td className="v">{s.price_valid}</td>
            </tr>
            <tr>
              <th rowSpan={2} className="top">ที่อยู่/Address</th>
              <td rowSpan={2} className="top addr">{addr}</td>
              <th>ชำระภายใน/Payment Term</th><td className="v">{s.payment_term}</td>
            </tr>
            <tr><th>กำหนดส่งสินค้า/Delivery Date</th><td className="v">{s.delivery}</td></tr>
          </tbody>
        </table>
      ) : (
        <table className="doc-info">
          <tbody>
            <tr>
              <th>ลูกค้า/Customer</th><td className="cust">{s.cust_name}</td>
              <th>{t.noLabel}</th><td className="v">{s.doc_no}</td>
            </tr>
            <tr>
              <th rowSpan={6} className="top">ที่อยู่/Address</th>
              <td rowSpan={6} className="top addr">{addr}</td>
              <th>วันที่/Date</th><td className="v">{slashDate(s.doc_date)}</td>
            </tr>
            <tr><th>อ้างอิง/Reference</th><td className="v">{s.reference || s.ref?.doc_no || ''}</td></tr>
            <tr><th>กำหนดยืนราคา/Stand Price Term</th><td className="v">{s.price_valid}</td></tr>
            <tr><th>ชำระภายใน/Payment Term</th><td className="v">{s.payment_term}</td></tr>
            <tr><th>ครบกำหนดชำระ/Due Date</th><td className="v">{slashDate(due)}</td></tr>
            <tr><th>กำหนดส่งสินค้า/Delivery Date</th><td className="v">{s.delivery}</td></tr>
          </tbody>
        </table>
      )}

      <table className="doc-items">
        <thead>
          {unitOnly ? (
            <tr>
              <th className="c no">ลำดับ</th>
              <th>รายการ</th>
              <th className="c">หน่วย</th>
              <th className="r">ราคา/หน่วย</th>
              {hasDisc && <th className="r">ส่วนลด</th>}
              {hasDisc && <th className="r">สุทธิ/หน่วย</th>}
            </tr>
          ) : (
            <tr>
              <th className="c no">ลำดับ</th>
              <th>รายการ</th>
              <th className="r">จำนวน</th>
              <th className="r">ราคา/หน่วย</th>
              {hasDisc && <th className="r">ส่วนลด</th>}
              <th className="r">จำนวนเงิน</th>
            </tr>
          )}
        </thead>
        <tbody>
          {rows.map((l) => unitOnly ? (
            <tr key={l.id}>
              <td className="c">{l.no}</td>
              <td>{l.name}</td>
              <td className="c">{l.unit}</td>
              <td className="r">{baht(l.unit_price)}</td>
              {hasDisc && <td className="r">{Number(l.discount_pct) ? Number(l.discount_pct) + '%' : '–'}</td>}
              {hasDisc && <td className="r">{baht(l.amount)}</td>}
            </tr>
          ) : (
            <tr key={l.id}>
              <td className="c">{l.no}</td>
              <td>{l.name}</td>
              <td className="r">{num(l.qty)} {l.unit}</td>
              <td className="r">{baht(l.unit_price)}</td>
              {hasDisc && <td className="r">{Number(l.discount_pct) ? Number(l.discount_pct) + '%' : '–'}</td>}
              <td className="r">{baht(l.amount)}</td>
            </tr>
          ))}
          {Array.from({ length: blank }).map((_, i) => (
            <tr key={'b' + i} className="blank">
              {Array.from({ length: unitOnly ? (hasDisc ? 6 : 4) : (hasDisc ? 6 : 5) }).map((__, j) => <td key={j}>&nbsp;</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      {!last && <div className="doc-cont">มีต่อหน้าถัดไป ({page + 1}/{total}) →</div>}
      {last && <>
      {unitOnly ? (
        <table className="doc-sum">
          <tbody>
            <tr>
              <td className="remarks unit-note">
                <b>หมายเหตุ / Remarks</b>
                <ul>
                  <li>ราคาข้างต้นเป็นราคาต่อหน่วย{Number(s.vat_rate) > 0 ? ' ยังไม่รวมภาษีมูลค่าเพิ่ม 7%' : ''}</li>
                  <li>ยอดรวมคำนวณตามจำนวนที่สั่งจริงในใบกำกับภาษี</li>
                  {s.note && <li>{s.note}</li>}
                </ul>
              </td>
            </tr>
          </tbody>
        </table>
      ) : (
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
      )}

      <table className="doc-sign">
        <tbody>
          <tr>
            <td>
              <div>{isQuote ? 'ยืนยันการสั่งซื้อ' : 'ได้รับสินค้าตามรายการข้างต้นเรียบร้อยแล้ว'}</div>
              <small>{isQuote
                ? `เซ็นยืนยันแล้วส่งกลับทางอีเมล ${SITE.email}`
                : 'Received in good order and condition'}</small>
              <div className="sign-line" />
              <div className="sign-name">( ........................................................ )</div>
              <div className="sign-date">วันที่ / Date ......../......../........</div>
            </td>
            <td>
              <div>{isQuote ? 'ผู้ออกใบเสนอราคา / Issued By' : 'ผู้มีอำนาจลงนาม / Authorized Signature'}</div>
              <small>{SITE.legalTh}</small>
              <div className="sign-line" />
              <div className="sign-name">( ........................................................ )</div>
              <div className="sign-date">วันที่ / Date {slashDate(s.doc_date)}</div>
            </td>
          </tr>
        </tbody>
      </table>
      </>}
    </article>
  );
}
