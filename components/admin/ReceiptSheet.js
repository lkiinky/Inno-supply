import { baht, bahtText, thaiMonth } from '@/lib/format';
import { fmtTaxId, slashDate, dueDate } from '@/lib/docs';
import { SITE } from '@/lib/site';

const cents = n => Math.round(Number(n)*100);
const unique = values => [...new Set(values.filter(Boolean))].join(', ');
function HeaderRow({labels,values}) {
  return <table><thead><tr>{labels.map(l=><th key={l}>{l.split('|')[0]}<br/>{l.split('|')[1]}</th>)}</tr></thead>
    {values && <tbody><tr>{values.map((v,i)=><td key={i} className="c">{v}</td>)}</tr></tbody>}</table>;
}
function Summary({r,base,discount}) {
  const rates=unique(r.items.map(i=>Number(i.vat_rate)+'%'));
  const sums=[
    ['รวมราคาสินค้า / Sub Total',(base+discount)/100],
    ['ส่วนลด / Discount',discount/100],
    ['จำนวนเงินหักส่วนลด / Total',base/100],
    ['ภาษี / VAT '+rates,(cents(r.amount)-base)/100],
    ['จำนวนเงินรวม / Grand Amount',r.amount],
  ];
  if (+r.wht) sums.push(['หัก ณ ที่จ่าย '+Number(r.wht_pct)+'%',r.wht],['รับสุทธิ / Net Received',r.received]);
  return <>
    <div className="rs-sum"><div><b>{bahtText(r.amount)}</b><hr/>หมายเหตุ / Remarks<br/>{r.note}</div>
      <table><tbody>{sums.map(([label,n])=><tr key={label}><td>{label}</td><td className="r">{baht(n)}</td></tr>)}</tbody></table>
    </div>
    <div className="rs-sign">
      <div>ชำระโดย / Payment By<br/>{[['cash','เงินสด Cash'],['cheque','เช็ค Cheque'],['transfer','โอน Transfer']].map(([k,v])=><span key={k}>{k===r.method?'☑':'☐'} {v} </span>)}
        <p>ธนาคาร / Bank {r.bank || '....................'}</p>{r.cheque_no} {slashDate(r.cheque_date)}</div>
      {['ผู้รับเงิน / Collector','ผู้ส่งสินค้า / Delivered By','ผู้รับสินค้า / Received By'].map((label,i)=><div key={label}>
        <div>{['กรณีชำระเงินเป็นเช็ค ใบเสร็จรับเงินนี้จะสมบูรณ์ต่อเมื่อได้รับเงินตามเช็คครบถ้วนแล้วเท่านั้น','','ได้รับสินค้าตามรายการข้างต้นแล้ว / Receive the above goods.'][i]}</div>
        <div style={{marginTop:'auto',borderTop:'1px dotted'}}>{label}<br/>วันที่ / Date ...................</div>
      </div>)}
    </div>
  </>;
}

export default function ReceiptSheet({r,copy,billing=false}) {
  const rows=[];
  let base=0, discount=0;
  const months=new Map();
  for(const it of r.items) {
    const m=it.doc_date.slice(0,7);
    if(!months.has(m)) months.set(m,[]);
    months.get(m).push(it);
  }
  let number=0;
  for(const [month,items] of months) {
    if(!billing && months.size>1) rows.push({title:thaiMonth(month)+' · '+items.length+' ใบกำกับ · รวมภาษี '+baht(items.reduce((n,i)=>n+cents(i.amount),0)/100)+' บาท'});
    for(const it of items) {
      if(billing) {
        rows.push({cells:[++number,+it.vat_rate?'ใบส่งสินค้า/ใบกำกับภาษี':'ใบส่งสินค้า/ใบแจ้งหนี้',it.doc_no,slashDate(it.doc_date),slashDate(dueDate(it.doc_date,it.payment_term)),baht(it.amount)]});
        continue;
      }
      const full=cents(it.amount)===cents(it.total);
      const net=Math.round(cents(it.amount)*cents(it.subtotal)/cents(it.total));
      base+=net;
      if(full && it.products?.length) {
        discount+=cents(it.discount);
        for(const p of it.products) rows.push({height:1+Math.ceil(p.name.length/26),cells:[++number,p.sku,<>{p.name}<br/>{it.doc_no}</>,p.unit,baht(p.qty),baht(p.unit_price),baht(p.discount_pct)+'%',baht(p.amount)]});
      } else {
        rows.push({height:2,cells:[++number,'',<>{full?'รับชำระ':'ชำระบางส่วน'} {it.doc_no}<br/>ยอดก่อนภาษี</>,'','','','',baht(net/100)]});
        for(const p of it.products||[]) {
          rows.push({height:1+Math.ceil(p.name.length/26),cells:['',p.sku,<>{p.name}<br/>อ้างอิง {it.doc_no}</>,p.unit,'','','','']});
        }
      }
    }
  }
  const pages=[[]];
  let used=0;
  for(const row of rows){
    const height=row.height || 1;
    if(used+height+(row.title?2:0)>20){pages.push([]);used=0}
    pages.at(-1).push(row); used+=height;
  }
  const term=unique(r.items.map(i=>i.payment_term));
  const branch=/^\d+$/.test(r.cust_branch)?'สาขาที่ '+r.cust_branch:r.cust_branch;
  const labels=billing?['ลำดับที่|No.','ชื่อบิล/เอกสาร|Bill or Document Name','เลขที่บิล|Bill No.','วันที่บิล|Issuing Date','วันครบกำหนดชำระเงิน|Due Date','จำนวนเงิน|Amount']:
    ['ลำดับ|No.','รหัสสินค้า|Product ID','รายการ|Description','หน่วย|Unit','จำนวน|Quantity','หน่วยละ|Unit Price','ส่วนลด|Discount','จำนวนเงิน|Amount'];
  return pages.map((page,index)=><article key={index} className={'doc rs'+(r.status==='void'?' is-void':'')}>
    <header><img src="/logo.png" width="105" alt=""/>
      <div><strong>{SITE.legalTh}</strong><br/>{SITE.addressShort}<br/>โทร {billing?'062-3693597':'034-491282'}　 แฟกซ์ 034-491282<br/>สาขา (Branch) {SITE.branch}　 เลขผู้เสียภาษีอากร (TAX ID) {SITE.taxId}</div>
      <div className="c">{billing?'ใบวางบิล':'ใบเสร็จรับเงิน'}<br/>{billing?'BILLING NOTE':'RECEIPT BILL'}<p>{copy}</p></div>
    </header>
    <div className="rs-info">
      <div>{billing?'บริษัท / Company':'ชื่อลูกค้า / Name'}　 {r.cust_name}　 {branch}
        <p>ที่อยู่ / Address　 {r.cust_address}</p>{billing && <>โทร / Tel.　 {r.phone||'-'}</>}</div>
      <div>เลขที่เอกสาร / Document No.　{r.doc_no}<br/>วันที่ / Date　{slashDate(r.doc_date)}<br/>
        {billing ? <>รหัสลูกค้า / Customer Code　{r.code}<br/>เงื่อนไขการชำระเงิน / Payment Term　{term}<br/></> : null}
        {(!billing || pages.length>1) && <>หน้าที่ / Page　{index+1} of {pages.length}<br/></>}
        เลขผู้เสียภาษี / Tax ID　{fmtTaxId(r.cust_tax_id)}</div>
    </div>
    {billing?<div className="c rs-ack">ได้รับบิลเงินเชื่อ หรือ เงินสดไว้ เพื่อตรวจสอบและพร้อมจะชำระเงินให้ตามบิลต่อไปนี้<br/>Have already received billing note and will pay the amount as followed</div>:
      <HeaderRow labels={['อ้างถึง|Ref NO.','กำหนดส่งสินค้า|Delivery Date','เงื่อนไขการชำระเงิน|Credit Term','วันครบกำหนด|Due Date','ส่วนลด|Discount','รหัสลูกค้า|Customer Code']}
        values={[r.billing_no && <a target="_top" href={'/admin/receipts/billing?bill='+encodeURIComponent(r.billing_no)} style={{color:'inherit'}}>{r.billing_no}</a>,'',term,r.items.length===1?slashDate(dueDate(r.items[0].doc_date,term)):'',discount?baht(discount/100):'',r.items[0].code]}/>}
    <table className="rs-lines"><colgroup>{(billing?[7,21,15,16,22,19]:[6,13,31,7,9,11,9,14]).map((w,i)=><col key={i} style={{width:w+'%'}}/>)}</colgroup>
      <thead><tr>{labels.map(l=><th key={l}>{l.split('|')[0]}<br/>{l.split('|')[1]}</th>)}</tr></thead>
      <tbody>{page.map((row,i)=><tr key={i}>{row.title?<td colSpan={8}><b>{row.title}</b></td>:row.cells.map((v,j)=><td key={j} style={{textAlign:j>=(billing?5:4)?'right':(!billing&&j===2?'left':'center')}}>{v}</td>)}</tr>)}</tbody>
    </table>
    <footer>{index<pages.length-1?'ต่อหน้าถัดไป / Continued':billing?<div className="rs-bottom">
      <b>รวมทั้งสิ้น / Total　　 {r.items.length}　　 ฉบับ / Items <span style={{float:'right'}}>รวมเงิน / Total Amount　　 {baht(r.amount)}</span></b><hr/>
      ข้าพเจ้าได้รับวางบิลตามรายการข้างต้นไว้ถูกต้องเรียบร้อยแล้ว<br/>I have received the above billing amount in good order
      <div style={{marginTop:'12mm',display:'flex',justifyContent:'space-between'}}><div>ผู้รับวางบิล ...................................................<br/>วันที่ / Date ................................................</div>
      <div>นัดให้เข้ามาติดต่อรับชำระเงิน/เช็คในวันที่ ................................<br/>Date of Collection</div></div>
    </div>:<Summary r={r} base={base} discount={discount}/>}</footer>
  </article>);
}
