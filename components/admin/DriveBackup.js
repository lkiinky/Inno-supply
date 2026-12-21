'use client';
import {useEffect,useState} from 'react';
import {useAdmin} from './AdminShell';
import {useApi,Msg} from './ui';
import ReviewDialog from './ReviewDialog';

const path='/api/admin/backup/drive';
const algo={name:'RSA-OAEP',hash:'SHA-256'};
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const url64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random=()=>url64(crypto.getRandomValues(new Uint8Array(32)));
function download(name,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  Object.assign(document.createElement('a'),{href:url,download:name}).click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function generate(){
  const pair=await crypto.subtle.generateKey({...algo,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt']);
  download('Inno-recovery-'+Date.now()+'.json',await crypto.subtle.exportKey('jwk',pair.privateKey));
}
async function restore(file,key){
  const f=JSON.parse(await file.text());
  const raw=await crypto.subtle.decrypt(algo,key,decode(f.wrapped));
  const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(f.iv)},aes,await new Blob([decode(f.body),decode(f.tag)]).arrayBuffer());
  const backup=JSON.parse(new TextDecoder().decode(data));
  if(backup.app!=='inno-supply')throw new Error();
  download('inno-restored.json',backup);
}
const actions={backup:'สำรองไป Google Drive ตอนนี้',check:'ตรวจสิทธิ์ Google Drive',enable:'เปิดสำรองอัตโนมัติ',disable:'หยุดสำรองอัตโนมัติ',disconnect:'หยุดและยกเลิกการเชื่อมต่อ'};
export default function DriveBackup(){
  const {api,isSuper}=useAdmin();
  const {data:s,error,reload}=useApi(path);
  const [key,setKey]=useState(null);
  const [pub,setPub]=useState(null);
  const [busy,setBusy]=useState(false);
  const [review,setReview]=useState(false);
  const [msg,setMsg]=useState(null);
  function fail(text){setMsg({kind:'err',text});setBusy(false)}
  async function run(action,extra={}){
    setBusy(true);setMsg(null);
    try{
      const res=await api(path,{method:'POST',body:{action,...extra}});
      if(action==='start'){window.location.assign(res.url);return}
      setMsg({kind:'ok',text:res.email?'ตรวจสิทธิ์สำเร็จ '+res.email:action==='connect'?'เชื่อมต่อแล้ว กรุณาทดสอบสำรองก่อนเปิดอัตโนมัติ':'ดำเนินการสำเร็จ'});
      reload();setBusy(false);
    }catch(e){fail(e.message);reload()}
  }
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    const pending=sessionStorage.getItem('drive-pending');
    if(!pending || !params.has('state'))return;
    sessionStorage.removeItem('drive-pending');
    window.history.replaceState(null,'',location.pathname);
    const v=JSON.parse(pending);
    if(params.get('state')!==v.state || !params.get('code') || Date.now()-v.at>600000) return fail('การเชื่อมต่อถูกยกเลิกหรือหมดเวลา');
    run('connect',{code:params.get('code'),verifier:v.verifier,publicKey:v.publicKey});
  },[]);
  async function start(){
    const verifier=random(),state=random();
    const challenge=url64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    sessionStorage.setItem('drive-pending',JSON.stringify({state,verifier,publicKey:pub,at:Date.now()}));
    run('start',{state,challenge});
  }
  async function readKey(file){
    setKey(null);setPub(null);setMsg(null);
    if(!file)return;
    try{
      const jwk=JSON.parse(await file.text());
      const priv=await crypto.subtle.importKey('jwk',jwk,algo,false,['decrypt']);
      const publicKey={n:jwk.n,e:jwk.e,kty:'RSA'};
      const p=await crypto.subtle.importKey('jwk',publicKey,algo,false,['encrypt']);
      const sample=random();
      const test=await crypto.subtle.encrypt(algo,p,new TextEncoder().encode(sample));
      if(new TextDecoder().decode(await crypto.subtle.decrypt(algo,priv,test))!==sample)throw new Error();
      setPub(publicKey);setKey(priv);
    }catch{fail('ไฟล์กุญแจไม่ถูกต้อง')}
  }
  return <section className="card" style={{marginTop:18}}>
    <h2 className="card-title">สำรองข้อมูลไป Google Drive</h2>
    {error || (!s?'กำลังตรวจสอบ…':<>
      <b>{s.connected?'เชื่อมต่อแล้ว · '+s.email:s.ready?'รอเชื่อมบัญชีบริษัท':'รอตั้งค่าเซิร์ฟเวอร์'}</b>
      <p>สำรองอัตโนมัติ · {s.auto?'เปิด':'ปิด'} · ทุกวันช่วง 22 น. เวลาไทย</p>
      <p className="muted">ไฟล์เข้ารหัสรวมสินค้า ลูกค้า เอกสารขาย สต็อกและคำขอราคา ไม่รวมบัญชีผู้ใช้ การตั้งค่า และประวัติการเข้าระบบ เก็บไฟล์เดิมไว้จนกว่าจะจัดการเองใน Drive</p>
      {s.last && <p>สำเร็จล่าสุด {new Date(s.last.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})} · <a className="docref" href={'https://drive.google.com/open?id='+encodeURIComponent(s.last.id)} target="_blank" rel="noreferrer">เปิดไฟล์</a></p>}
      {s.error && <p role="alert">{s.error}</p>}
      {!s.ready && <details><summary style={{cursor:'pointer'}}>สิ่งที่ต้องตั้งค่าก่อนใช้งาน</summary>
        <p>เปิด Google Drive API และสร้าง OAuth Client แบบ Web application ในโปรเจกต์ของบริษัท กำหนด Redirect URI เป็น https://www.innosupply.co/admin/settings</p>
        <p>ตั้งค่า GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, DRIVE_TOKEN_KEY (สุ่มเลขฐานสิบหก 64 ตัว) และ CRON_SECRET (ค่าสุ่มแยก) ใน Vercel Production แล้ว Deploy ใหม่ ห้ามส่งรหัสลับในแชต</p>
      </details>}
      {isSuper?<><hr/>
        <h3>กุญแจกู้คืน</h3>
        <p>สร้างครั้งแรกที่เครื่องเจ้าของบริษัท แล้วเลือกไฟล์เดิมกลับมาตรวจสอบ เก็บแยกจาก Drive หากกุญแจหายจะเปิดไฟล์สำรองเดิมไม่ได้</p>
        {!s.connected && <button className="btn outline" disabled={!s.ready||busy} onClick={()=>generate().catch(()=>fail('สร้างกุญแจไม่สำเร็จ'))}>สร้างและเก็บกุญแจใหม่</button>}
        <p><label>เลือกกุญแจบนเครื่องนี้ <input type="file" accept=".json" onChange={e=>readKey(e.target.files[0])}/></label></p>
        {key && <p>ตรวจสอบกุญแจแล้ว · <label>เลือกไฟล์ .innobackup เพื่อถอดรหัสเป็น JSON บนเครื่อง <input type="file" accept=".innobackup" onChange={e=>e.target.files[0] && restore(e.target.files[0],key).catch(()=>fail('เปิดไฟล์ไม่ได้ ตรวจสอบกุญแจและไฟล์สำรอง'))}/></label></p>}
        <div style={{display:'grid',gap:10}}>
          {!s.connected?<button className="btn" disabled={!s.ready||!pub||busy} onClick={start}>เชื่อม Google Drive ของบริษัท</button>:
            ['backup','check',s.auto?'disable':'enable','disconnect'].map(a=><button key={a} className={'btn '+(a==='backup'?'':'outline')} disabled={busy||!s.ready} onClick={()=>a==='disconnect'?setReview(true):run(a)}>{actions[a]}</button>)}
        </div>
        {review && <ReviewDialog title="ยกเลิกการเชื่อมต่อ Google Drive" action="ยืนยันยกเลิก" busy={busy} onBack={()=>setReview(false)} onConfirm={()=>{setReview(false);run('disconnect')}}>ระบบจะหยุดสำรองและถอนสิทธิ์ ไฟล์เดิมยังอยู่ใน Drive</ReviewDialog>}
      </>:<p>เฉพาะ Super Admin จัดการการเชื่อมต่อและกุญแจได้</p>}
    </>)}
    <Msg msg={msg}/>
  </section>;
}
