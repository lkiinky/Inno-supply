import { adminRoute, json, readBody, HttpError, logAction } from '@/lib/auth';
import { setSetting } from '@/lib/settings';
import { ready, state, unseal, account, accessFor, connect, consent, backupDrive } from '@/lib/drive';

export const dynamic='force-dynamic';
export const GET=adminRoute(async()=>{
  const {auth,last,error,auto}=await state();
  return json({ready,last,error,auto,connected:!!auth,email:ready && auth?unseal(auth).email:null});
},{role:'admin'});

export const POST=adminRoute(async(req,ctx,user)=>{
  if(req.headers.get('origin')!=='https://www.innosupply.co' || !req.headers.get('content-type')?.includes('application/json'))
    throw new HttpError(403,'ใช้เว็บ www.innosupply.co เท่านั้น');
  const b=await readBody(req);
  const {auth}=await state();
  if(!ready) throw new HttpError(400,'ยังไม่ได้ตั้งค่าเซิร์ฟเวอร์');
  if(b.action==='start' && !auth) return json({url:consent(b.state,b.challenge)});
  if(b.action==='connect' && !auth) await connect(b);
  else if(!auth) throw new HttpError(400,'ยังไม่ได้เชื่อม Google Drive');
  else if(b.action==='check') return json({email:await account(await accessFor(auth))});
  else if(b.action==='backup') await backupDrive();
  else if(b.action==='enable' || b.action==='disable') await setSetting('drive_auto',b.action==='enable'?'on':'off');
  else if(b.action==='disconnect'){
    await setSetting('drive_auto','off');
    const r=await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',body:new URLSearchParams({token:unseal(auth).refresh_token})});
    if(!r.ok && r.status!==400) throw new HttpError(400,'หยุดสำรองแล้ว แต่ถอนสิทธิ์ไม่สำเร็จ');
    await setSetting('drive_auth',null);
  }else throw new HttpError(400,'คำสั่งไม่ถูกต้อง');
  await logAction(user,'backup',{summary:'Google Drive · '+b.action});
  return json({ok:true});
},{role:'super'});
