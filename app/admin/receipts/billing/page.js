'use client';
import { useState } from 'react';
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
  const [history,setHistory]=useState(month);
  const [customer,setCustomer]=useState('');
  const [ids,setIds]=useState([]);
  const [bill,open]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const [copy,setCopy]=useState('ต้นฉบับ');
  const unpaid=useApi('/api/admin/receipts/unpaid');
  const list=useApi(history && '/api/admin/billing?month='+history);
  const rows=(unpaid.data||[]).filter(r=>r.doc_date.startsWith(month));
  const customers=new Map(rows.map(r=>[String(key(r)),r.cust_name+' '+(r.cust_branch||'')]));
  const invoices=rows.filter(r=>String(key(r))===customer);
  const left=r=>Number(r.total)-Number(r.paid);
  const total=invoices.reduce((n,r)=>n+(ids.includes(r.id)?left(r):0),0);
  async function save(){
    if(!confirm('ออกใบวางบิล '+ids.length+' รายการ รวม '+baht(total)+' บาท?')) return;
    setBusy(true); fail('');
    try {
      const result=await api('/api/admin/billing',{method:'POST',body:{date,ids}});
      setHistory(date.slice(0,7)); list.reload(); open(result); setIds([]);
    } catch(e){fail(e.message)} finally {setBusy(false)}
  }
  return <>
    <div className="no-print"><DocTabs current="billing"/>
    <PageHead title="ใบวางบิล" sub="วางบิลตามยอดค้างชำระ โดยยังไม่บันทึกการรับเงิน"/>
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
        <button className="btn" disabled={busy||!ids.length||!date} onClick={save}>ออกใบวางบิล · {ids.length} รายการ · ฿{baht(total)}</button>
      </section></WriteOnly>
      <section className="card"><Field label="ประวัติตามเดือนที่วางบิล"><input type="month" value={history} onChange={e=>setHistory(e.target.value)}/></Field>
        {list.error || (list.loading?'กำลังโหลด…':!list.data?.length?'ไม่มีรายการ':'')}
        {list.data?.map(b=><p key={b.id}><button className="btn outline" onClick={()=>{setCopy('ต้นฉบับ');open(b)}}>{b.doc_no}</button> {b.snapshot.cust_name} · ฿{baht(b.snapshot.amount)}</p>)}
      </section>
    </div>}
  </>;
}
