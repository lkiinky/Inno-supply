import crypto from 'node:crypto';
import { getSettings, setSetting } from '@/lib/settings';
import { exportBackup } from '@/lib/backup';
import { HttpError } from '@/lib/auth';
import { todayISO } from '@/lib/format';

const {GOOGLE_CLIENT_ID:client_id, GOOGLE_CLIENT_SECRET:client_secret, DRIVE_TOKEN_KEY, CRON_SECRET}=process.env;
export const ready=!!(client_id && client_secret && CRON_SECRET && /^[a-f0-9]{64}$/i.test(DRIVE_TOKEN_KEY||''));
const redirect_uri='https://www.innosupply.co/admin/settings';
const scope='https://www.googleapis.com/auth/drive.file';
const b64=b=>b.toString('base64');
const bytes=s=>Buffer.from(s,'base64');
function seal(data,key) {
  const iv=crypto.randomBytes(12);
  const c=crypto.createCipheriv('aes-256-gcm',key,iv);
  const body=Buffer.concat([c.update(JSON.stringify(data)),c.final()]);
  return {iv:b64(iv),body:b64(body),tag:b64(c.getAuthTag())};
}
function tokenKey(){return Buffer.from(DRIVE_TOKEN_KEY,'hex')}
export function unseal(value){
  const {iv,tag,body}=JSON.parse(value);
  const c=crypto.createDecipheriv('aes-256-gcm',tokenKey(),bytes(iv));
  c.setAuthTag(bytes(tag));
  return JSON.parse(Buffer.concat([c.update(bytes(body)),c.final()]).toString());
}
export async function state(){
  const s=await getSettings(['drive_auth','drive_last','drive_error','drive_auto']);
  return {auth:s.drive_auth,last:s.drive_last && JSON.parse(s.drive_last),error:s.drive_error,auto:s.drive_auto==='on'};
}
async function google(url,options){
  const r=await fetch(url,{...options,cache:'no-store',redirect:'error'});
  if(!r.ok) throw new HttpError(400,'Google Drive ตอบกลับ '+r.status+' กรุณาตรวจสิทธิ์และพื้นที่คงเหลือ');
  return r;
}
async function token(params){
  return (await google('https://oauth2.googleapis.com/token',{method:'POST',
    body:new URLSearchParams({client_id,client_secret,...params})})).json();
}
export function consent(state,challenge){
  return 'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
    client_id,redirect_uri,response_type:'code',scope,access_type:'offline',prompt:'consent select_account',
    state,code_challenge:challenge,code_challenge_method:'S256'
  });
}
export async function account(access){
  const r=await google('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:{Authorization:'Bearer '+access}});
  const email=(await r.json()).user?.emailAddress;
  if(!email) throw new HttpError(400,'ตรวจบัญชี Google ไม่สำเร็จ');
  return email[0]+'••••@••••';
}
export async function connect({code,verifier,publicKey}){
  if(publicKey?.kty!=='RSA' || publicKey.d || publicKey.e!=='AQAB' || bytes(publicKey.n).length!==384)
    throw new HttpError(400,'กุญแจไม่ถูกต้อง');
  const key={kty:'RSA',n:publicKey.n,e:publicKey.e};
  crypto.createPublicKey({key,format:'jwk'});
  const t=await token({code,code_verifier:verifier,redirect_uri,grant_type:'authorization_code'});
  if(!t.refresh_token || !t.scope?.split(' ').includes(scope)) throw new HttpError(400,'กรุณาอนุญาตการสำรองข้อมูล Google Drive');
  const email=await account(t.access_token);
  await setSetting('drive_auto','off');
  await setSetting('drive_last',null);
  await setSetting('drive_error',null);
  await setSetting('drive_auth',JSON.stringify(seal({email,key,refresh_token:t.refresh_token},tokenKey())));
}
export async function accessFor(auth){
  const {refresh_token}=unseal(auth);
  return (await token({refresh_token,grant_type:'refresh_token'})).access_token;
}
export function encryptedFile(backup,key){
  const session=crypto.randomBytes(32);
  const wrapped=crypto.publicEncrypt({key:crypto.createPublicKey({key,format:'jwk'}),oaepHash:'sha256'},session);
  return Buffer.from(JSON.stringify({version:1,wrapped:b64(wrapped),...seal(backup,session)}));
}
export async function backupDrive(auto=false){
  const s=await state();
  if(auto && (!s.auto || !s.auth || s.last?.autoDay===todayISO())) return;
  if(!s.auth) throw new HttpError(400,'ยังไม่ได้เชื่อม Google Drive');
  try{
    const access=await accessFor(s.auth);
    const headers={Authorization:'Bearer '+access};
    const backup=await exportBackup();
    const file=encryptedFile(backup,unseal(s.auth).key);
    const name='Inno-Supply-'+(auto?'auto-':'')+backup.exported_at.replace(/[:.]/g,'-')+'.innobackup';
    const init=await google('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,md5Checksum',{
      method:'POST',headers:{...headers,'Content-Type':'application/json'},
      body:JSON.stringify({name,appProperties:{innoBackup:auto?'daily':'manual'}})
    });
    const url=init.headers.get('location');
    if(!url || new URL(url).origin!=='https://www.googleapis.com') throw new Error('Invalid upload destination');
    const result=await (await google(url,{method:'PUT',headers,body:file})).json();
    if(!result.id || Number(result.size)!==file.length || result.md5Checksum!==crypto.createHash('md5').update(file).digest('hex'))
      throw new Error('Drive upload verification failed');
    if((await state()).auth!==s.auth) return;
    await setSetting('drive_last',JSON.stringify({name,id:result.id,at:backup.exported_at,autoDay:auto?todayISO():s.last?.autoDay}));
    await setSetting('drive_error',null);
  }catch{
    await setSetting('drive_error','สำรองไม่สำเร็จ กรุณาตรวจสิทธิ์และลองอีกครั้ง');
    throw new HttpError(400,'สำรองไม่สำเร็จ กรุณาตรวจสิทธิ์และพื้นที่ Google Drive');
  }
}
