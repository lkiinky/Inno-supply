'use client';
import { useState } from 'react';
import ReviewDialog from '@/components/admin/ReviewDialog';
import Link from 'next/link';
import { useAdmin, WriteOnly } from '@/components/admin/AdminShell';
import { useApi, PageHead, Field } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import DocPreview, { printDoc } from '@/components/admin/DocPreview';
import ReceiptSheet from '@/components/admin/ReceiptSheet';
import { baht, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

const key = r => r.customer_id || JSON.stringify([r.cust_name,r.cust_tax_id,r.cust_branch]);
export default function Billing() {
  const {api}=useAdmin();
  const [date,setDate]=useState(todayISO());
  const [month,setMonth]=useState(todayISO().slice(0,7));
  const [history,setHistory]=useState('');
  const [review,setReview]=useState(false);
  const [notice,setNotice]=useState('');
  const [customer,setCustomer]=useState('');
  const [ids,setIds]=useState([]);
  const [bill,open]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const [copy,setCopy]=useState('ต้นฉบับ');
  const unpaid=useApi('/api/admin/receipts/unpaid');
  const list=useApi('/api/admin/billing?month='+(history||'all'));
  const rows=(unpaid.data||[]).filter(r=>r.doc_date.startsWith(month));
  const customers=new Map(rows.map(r=>[String(key(r)),r.cust_name+' '+(r.cust_branch||'')]));
  const invoices=rows.filter(r=>String(key(r))===customer);
  const left=r=>Number(r.total)-Number(r.paid);
  const total=invoices.reduce((n,r)=>n+(ids.includes(r.id)?left(r):0),0);
  async function save(){
    if(busy) return;
    setBusy(true); fail('');
    try {
      const result=await api('/api/admin/billing',{method:'POST',body:{date,ids}});
      if (!result?.doc_no) throw new Error('ยังยืนยันผลไม่ได้ กรุณารีเฟรชประวัติก่อนลองใหม่');
      setNotice((result.reused?'พบใบเดิม ไม่ได้ออกซ้ำ ':'บันทึกสำเร็จ ')+result.doc_no);
      setCopy('ต้นฉบับ'); setHistory(''); list.reload(); open(result); setIds([]);
      window.scrollTo(0,0);
    } catch(e){list.reload();fail(e.message)} finally {setBusy(false);setReview(false)}
  }
  return <>
    <div className="no-print"><DocTabs current="billing"/>
    <PageHead title="ใบวางบิล" sub="วางบิลตามยอดค้างชำระ โดยยังไม่บันทึกการรับเงิน"/>
    {notice && <p role="status"><b>{notice}</b></p>}
    {review && <ReviewDialog title="ตรวจสอบใบวางบิล" action="ยืนยันบันทึกใบวางบิล" busy={busy} onBack={()=>setReview(false)} onConfirm={save}>
      <p>{customers.get(customer)} · {slashDate(date)}</p>
      {invoices.filter(r=>ids.includes(r.id)).map(r=><p key={r.id}>{r.doc_no} · ฿{baht(left(r))}</p>)}
      <b>รวม {ids.length} รายการ · ฿{baht(total)}</b>
    </ReviewDialog>}
    {bill && <div className="adm-head-actions">
      <button className="btn outline" onClick={()=>open(null)}>กลับรายการ</button>
      <button className="btn outline" onClick={()=>setCopy(copy==='ต้นฉบับ'?'สำเนา':'ต้นฉบับ')}>{copy} ⇄</button>
      <button className="btn" onClick={()=>printDoc('bl-page')}>พิมพ์ / PDF</button>
      <WriteOnly><Link className="btn" href={'/admin/receipts/new?bill='+encodeURIComponent(bill.doc_no)+bill.snapshot.items.map(i=>'&sale='+i.sale_id).join('')}>ออกใบเสร็จ</Link></WriteOnly>
    </div>}</div>
    {bill ? <DocPreview id="bl-page"><ReceiptSheet billing r={{...bill.snapshot,...bill}} copy={copy}/></DocPreview> :
    <div className="sale-grid">
      <WriteOnly><section className="card">
        <Field label="เดือนที่ออกใบกำกับ"><input type="month" value={month} onChange={e=>{setMonth(e.target.value); setCustomer('');setIds([])}}/></Field>
        <Field label="ลูกค้า"><select value={customer} onChange={e=>{setCustomer(e.target.value);setIds(rows.filter(r=>String(key(r))===e.target.value).map(r=>r.id))}}>
          <option value="">เลือกลูกค้าที่มียอดค้าง</option>
          {[...customers].map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></Field>
        {unpaid.error || (unpaid.loading?'กำลังโหลด…':!rows.length?'ไม่มีใบกำกับค้างในเดือนนี้':'')}
        <div className="rc-inv">{invoices.map(r=><label key={r.id}>
          <input type="checkbox" checked={ids.includes(r.id)} onChange={e=>setIds(e.target.checked?[...ids,r.id]:ids.filter(id=>id!==r.id))}/>
          <span>{r.doc_no} · {slashDate(r.doc_date)}</span><b>{baht(left(r))}</b>
        </label>)}</div>
        <Field label="วันที่วางบิล"><input type="date" max={todayISO()} value={date} onChange={e=>setDate(e.target.value)}/></Field>
        <p role="alert">{error}</p>
        <button className="btn" disabled={busy||!ids.length||!date} onClick={()=>{setNotice('');setReview(true)}}>ออกใบวางบิล · {ids.length} รายการ · ฿{baht(total)}</button>
      </section></WriteOnly>
      <section className="card"><h2 className="card-title">ประวัติใบวางบิล {history?'':'· ทุกเดือน'}</h2>
        <button className="btn outline" onClick={()=>{setHistory('');list.reload()}}>ดูทุกเดือน</button>{' '}
        <button className="btn outline" onClick={list.reload}>รีเฟรชประวัติ</button>
        <Field label="กรองตามเดือนที่วางบิล"><input type="month" value={history} onChange={e=>setHistory(e.target.value)}/></Field>
        {list.error || (list.loading?'กำลังโหลด…':!Array.isArray(list.data)?'โหลดประวัติไม่สำเร็จ':!list.data.length?(history?'ไม่พบใบวางบิลในเดือนนี้':'ยังไม่มีใบวางบิลที่บันทึกไว้') : '')}
        {Array.isArray(list.data) && list.data.map(b=><p key={b.id}><button className="btn outline" onClick={()=>{setNotice('');setCopy('ต้นฉบับ');open(b);window.scrollTo(0,0)}}>{b.doc_no}</button> {slashDate(b.doc_date)} · {b.snapshot.cust_name} · ฿{baht(b.snapshot.amount)}</p>)}
      </section>
    </div>}
  </>;
}
