// เอกสารแบบฟอร์มบริษัท (ใบเสนอราคา / ใบส่งสินค้า-ใบกำกับภาษี) สำหรับดูและพิมพ์ A4
// ใบกำกับใช้หน้าตาตามแบบฟอร์มเดิมของบริษัท: ช่องข้อมูล 6 ช่อง · ตาราง 8 คอลัมน์ · ช่องเซ็น 4 ช่อง
import { baht, bahtText, num } from '@/lib/format';
import { docTitle, dueDate, fmtTaxId, slashDate } from '@/lib/docs';
import { SITE } from '@/lib/site';

// จำนวนบรรทัดต่อหน้า A4: หน้าสุดท้ายมีสรุปยอด+ช่องเซ็น จึงได้น้อยกว่าหน้าที่ต่อเนื่อง
// จำนวนแถว/หน้า เผื่อขอบไว้ ไม่ให้ตาราง+สรุปยอด+ช่องเซ็น (สูง 180px) ดันเกินหน้า A4 ตอนพิมพ์
const ROWS = {
  quote: { last: 12, cont: 24 },
  invoice: { last: 13, cont: 23 }, // หัวใบกำกับสูงกว่า (แถวข้อมูล 6 ช่อง + ตาราง meta) จึงเผื่อขอบมากกว่า
};
const rowsOf = (s) => ROWS[s.doc_type === 'quote' ? 'quote' : 'invoice'];
// ใบเสนอราคาแบบราคาต่อหน่วยไม่มีกล่องสรุปยอด หน้าสุดท้ายจึงใส่ได้มากกว่าเล็กน้อย
const rowsLast = (s) => rowsOf(s).last + (s.doc_type === 'quote' && s.unit_only ? 4 : 0);

function paginate(lines, last, cont) {
  const pages = [];
  let rest = lines.map((l, i) => ({ ...l, no: i + 1 }));
  while (rest.length > last) {
    const take = Math.min(cont, rest.length - 1); // เหลืออย่างน้อย 1 บรรทัดไว้หน้าสุดท้าย
    pages.push(rest.slice(0, take));
    rest = rest.slice(take);
  }
  pages.push(rest);
  return pages;
}

export default function DocSheet({ s, copy }) {
  const pages = paginate(s.lines, rowsLast(s), rowsOf(s).cont);
  return pages.map((rows, i) => (
    <Page key={i} s={s} copy={copy} rows={rows} page={i + 1} total={pages.length} />
  ));
}

const branchText = (b) => (b ? (/^\d+$/.test(b) ? 'สาขาที่ ' + b : b) : '');
// ข้อความฉบับบนหัวใบกำกับ ตามแบบเดิม
const COPY_LABEL = { 'ต้นฉบับ': 'ต้นฉบับ/ORIGINAL (สำหรับลูกค้า)', 'สำเนา': 'สำเนา/COPY' };
const Sign = ({ label, date, children }) => (
  <td>
    <div className="sign-note">{children}</div>
    <div className="sign-line" />
    <div className="sign-label">{label}</div>
    <div className="sign-date">วันที่/Date {date || '........................'}</div>
  </td>
);

function Page({ s, copy, rows, page, total }) {
  const t = docTitle(s);
  const isQuote = s.doc_type === 'quote';
  const unitOnly = isQuote && s.unit_only;
  const last = page === total;
  const sub = Number(s.subtotal) + Number(s.discount || 0);
  const r = rowsOf(s);
  // เติมบรรทัดว่างให้ตารางยาวเต็มหน้า A4 (เหมือนแบบฟอร์มกระดาษ)
  const blank = Math.max(0, (last ? rowsLast(s) : r.cont) - rows.length);
  const hasDisc = s.lines.some((l) => Number(l.discount_pct) > 0);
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
  const cols = unitOnly ? (hasDisc ? 6 : 4) : isQuote ? (hasDisc ? 6 : 5) : 8;

  return (
    <article className={'doc' + (isQuote ? '' : ' inv') + (s.status === 'void' ? ' is-void' : '')}>
      <header className="doc-head">
        <img className="doc-logo" src="/logo.png" alt="" />
        <div className="doc-co">
          <b>{SITE.legalTh}</b>
          <div>{SITE.addressShort}</div>
          <div>โทร {SITE.phone}{s.sales_phone ? <> &nbsp; ฝ่ายขาย {s.sales_phone}</> : null} &nbsp; อีเมล {SITE.email}</div>
          <div>สาขา (Branch) {SITE.branch} &nbsp; เลขผู้เสียภาษีอากร(TAX ID) {SITE.taxId}</div>
        </div>
        {isQuote ? (
          <div className="doc-title">
            {copy && <span className="doc-copy">{copy}</span>}
            <div>{t.label}</div>
            <div>{t.en}</div>
            {total > 1 && <div className="doc-page">หน้า {page}/{total}</div>}
          </div>
        ) : (
          <div className="doc-title inv-title">
            <small>เอกสารออกเป็นชุด</small>
            <div>{t.label}</div>
            <div>{t.en}</div>
            {copy && <b className="inv-copy">{COPY_LABEL[copy] || copy}</b>}
          </div>
        )}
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
        <>
          <table className="doc-info">
            <tbody>
              <tr>
                <th>ชื่อลูกค้า/Name</th>
                <td className="cust">{s.cust_name}{s.cust_branch ? <span className="inv-branch">{branchText(s.cust_branch)}</span> : null}</td>
                <th>เลขที่เอกสาร/No.</th><td className="v">{s.doc_no}</td>
              </tr>
              <tr>
                <th rowSpan={3} className="top">ที่อยู่/Address</th>
                <td rowSpan={3} className="top addr">{s.cust_address}</td>
                <th>วันที่/Date</th><td className="v">{slashDate(s.doc_date)}</td>
              </tr>
              <tr><th>หน้าที่/Page</th><td className="v">{page} / {total}</td></tr>
              <tr><th>เลขผู้เสียภาษี/Tax ID</th><td className="v">{fmtTaxId(s.cust_tax_id)}</td></tr>
            </tbody>
          </table>
          <table className="inv-meta">
            <thead>
              <tr>
                <th>อ้างถึง<br />Ref NO.</th>
                <th>กำหนดส่งสินค้า<br />Delivery Date</th>
                <th>เงื่อนไขการชำระเงิน<br />Credit Term</th>
                <th>วันครบกำหนด<br />Due Date</th>
                <th>เลขที่<br />Document No</th>
                <th>รหัสลูกค้า<br />Customer Code</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{s.reference || s.ref?.doc_no || ''}</td>
                <td>{s.delivery}</td>
                <td>{s.payment_term}</td>
                <td>{slashDate(due)}</td>
                <td>{s.po?.no || ''}</td>
                <td>{s.cust_code}</td>
              </tr>
            </tbody>
          </table>
        </>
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
          ) : isQuote ? (
            <tr>
              <th className="c no">ลำดับ</th>
              <th>รายการ</th>
              <th className="r">จำนวน</th>
              <th className="r">ราคา/หน่วย</th>
              {hasDisc && <th className="r">ส่วนลด</th>}
              <th className="r">จำนวนเงิน</th>
            </tr>
          ) : (
            <tr>
              <th className="c no">ลำดับ<br />No.</th>
              <th className="c code">รหัสสินค้า<br />Product ID</th>
              <th className="c">รายการ<br />Description</th>
              <th className="c unit">หน่วย<br />Unit</th>
              <th className="r">จำนวน<br />Quantity</th>
              <th className="r">หน่วยละ<br />Unit Price</th>
              <th className="r disc">ส่วนลด<br />Discount</th>
              <th className="r">จำนวนเงิน<br />Amount</th>
            </tr>
          )}
        </thead>
        <tbody>
          {rows.map((l) => unitOnly ? (
            <tr key={l.id}>
              <td className="c">{l.no}</td>
              <td>{l.name}</td>
              <td className="c">1 {l.unit && !/^\s*\d+\s*$/.test(l.unit) ? l.unit : 'ตัว'}</td>
              <td className="r">{baht(l.unit_price)}</td>
              {hasDisc && <td className="r">{Number(l.discount_pct) ? Number(l.discount_pct) + '%' : '–'}</td>}
              {hasDisc && <td className="r">{baht(l.amount)}</td>}
            </tr>
          ) : isQuote ? (
            <tr key={l.id}>
              <td className="c">{l.no}</td>
              <td>{l.name}</td>
              <td className="r">{num(l.qty)} {l.unit}</td>
              <td className="r">{baht(l.unit_price)}</td>
              {hasDisc && <td className="r">{Number(l.discount_pct) ? Number(l.discount_pct) + '%' : '–'}</td>}
              <td className="r">{baht(l.amount)}</td>
            </tr>
          ) : (
            <tr key={l.id}>
              <td className="c">{l.no}</td>
              <td className="c">{l.sku || ''}</td>
              <td>{l.name}</td>
              <td className="c">{l.unit}</td>
              <td className="r">{baht(l.qty)}</td>
              <td className="r">{baht(l.unit_price)}</td>
              <td className="r">{Number(l.discount_pct || 0).toFixed(2)}%</td>
              <td className="r">{baht(l.amount)}</td>
            </tr>
          ))}
          {Array.from({ length: blank }).map((_, i) => (
            <tr key={'b' + i} className="blank">
              {Array.from({ length: cols }).map((__, j) => <td key={j}>&nbsp;</td>)}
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
            <td rowSpan={4} className="remarks"><b>หมายเหตุ / Remarks</b><div>{s.note}</div>
              {s.po && s.po.ordered != null && (
                <div className="po-remain">
                  {s.po.remaining > 0 ? <>คงค้างส่งอีก <b>{num(s.po.remaining)} {s.po.unit}</b></>
                    : s.po.remaining === 0 ? <b>ส่งครบตาม PO แล้ว</b>
                      : <>ส่งเกินยอดสั่ง {num(-s.po.remaining)} {s.po.unit}</>}
                  <small> (สั่งตาม PO {num(s.po.ordered)} · ส่งแล้วรวม {num(s.po.shipped)} {s.po.unit})</small>
                </div>
              )}
            </td>
            <th>ส่วนลด / Discount</th><td className="v">{baht(s.discount)}</td>
          </tr>
          <tr><th>จำนวนเงินหักส่วนลด / Total</th><td className="v">{baht(s.subtotal)}</td></tr>
          <tr><th>ภาษี / VAT <span className="rate">{Number(s.vat_rate).toFixed(2)}%</span></th><td className="v">{baht(s.vat)}</td></tr>
          <tr className="grand"><th>จำนวนเงินรวม / Grand {isQuote ? 'Total' : 'Amount'}</th><td className="v">{baht(s.total)}</td></tr>
        </tbody>
      </table>
      )}

      {isQuote ? (
        <table className="doc-sign">
          <tbody>
            <tr>
              <td>
                <div>ยืนยันการสั่งซื้อ</div>
                <small>{`เซ็นยืนยันแล้วส่งกลับทางอีเมล ${SITE.email}`}</small>
                <div className="sign-line" />
                <div className="sign-name">( ........................................................ )</div>
                <div className="sign-date">วันที่ / Date ......../......../........</div>
              </td>
              <td>
                <div>ผู้ออกใบเสนอราคา / Issued By</div>
                <small>{SITE.legalTh}</small>
                <div className="sign-line" />
                <div className="sign-name">( ........................................................ )</div>
                <div className="sign-date">วันที่ / Date {slashDate(s.doc_date)}</div>
              </td>
            </tr>
          </tbody>
        </table>
      ) : (
        // ช่องเซ็น 4 ช่องตามแบบฟอร์มเดิม
        <table className="inv-sign">
          <tbody>
            <tr>
              <Sign label="ผู้รับเงิน/Cashier" />
              <Sign label="ผู้รับสินค้า/Received By">
                ได้รับสินค้าตามรายการข้างต้นนี้ไว้เรียบร้อยแล้ว<br /><small>Receive the above goods in good order and condition</small>
              </Sign>
              <Sign label="ผู้ส่งสินค้า/Delivered By" />
              <Sign label="ผู้อนุมัติ/Authorized Signature" />
            </tr>
          </tbody>
        </table>
      )}
      </>}
    </article>
  );
}
