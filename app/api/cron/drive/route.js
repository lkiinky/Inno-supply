import { ready,backupDrive } from '@/lib/drive';
import { json } from '@/lib/auth';

export const dynamic='force-dynamic';
export async function GET(req){
  if(!process.env.CRON_SECRET) return json({disabled:true});
  if(req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET) return json({error:'Unauthorized'},401);
  if(!ready) return json({disabled:true});
  try{ await backupDrive(true); return json({ok:true}); }
  catch{ return json({error:'Backup failed'},500); }
}
