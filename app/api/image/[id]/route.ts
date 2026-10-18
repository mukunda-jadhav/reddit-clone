import {identity,one,community,bucket,demand,fail,role,donation} from '../../../lib/server';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){try{
 const {id}=await params,user=await identity(),m=await one('SELECT * FROM media WHERE id=?',id);
 if(m){
   if(m.scope==='donation'){const d=await donation();demand((d.enabled&&d.qr===id)||m.owner===user||['superadmin','moderator'].includes(await role(user)),'Not found.',404)}
   else if(m.scope==='report'){const r=await one('SELECT * FROM user_reports WHERE evidence=?',id);const owner=r?.community?await one('SELECT owner FROM communities WHERE id=?',r.community):null;demand(m.owner===user||((await role(user))==='superadmin')||owner?.owner===user,'Not found.',404)}
   else if(m.owner!==user){
     if(m.scope==='chat'){demand(user&&m.recipient===user&&await one('SELECT 1 FROM messages WHERE media=? AND (sender=? OR recipient=?)',id,user,user),'Not found.',404)}
     else if(m.scope==='post'){const p=await one('SELECT community FROM posts WHERE media=?',id);demand(p,'Not found.',404);await community(p.community,user)}
     else if(m.scope==='branding'){demand(await one('SELECT 1 FROM communities WHERE id=? AND (icon=? OR banner=?)',m.community,id,id),'Not found.',404);await community(m.community,user)}
     else demand(await one('SELECT 1 FROM profiles WHERE avatar=?',id),'Not found.',404);
   } else if(m.scope==='post'||m.scope==='branding'){await community(m.community,user)}
 }else{const p=await one('SELECT community FROM posts WHERE image=?',id);demand(p,'Not found.',404);await community(p.community,user)}
 const head=await bucket().head(id);demand(head,'Not found.',404);
 const range=req.headers.get('range');let offset=0,length=head!.size,status=200;
 if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);demand(match&&(match[1]||match[2]),'Invalid range.',416);
 if(match![1]){offset=Number(match![1]);const end=match![2]?Math.min(Number(match![2]),head!.size-1):head!.size-1;length=end-offset+1}else{length=Math.min(Number(match![2]),head!.size);offset=head!.size-length}
 demand(offset>=0&&offset<head!.size&&length>0,'Invalid range.',416);status=206;}
 const obj=await bucket().get(id,status===206?{range:{offset,length}}:{});demand(obj,'Not found.',404);
 return new Response(obj!.body,{status,headers:{'Content-Type':head!.httpMetadata?.contentType||'application/octet-stream','Content-Length':String(length),'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store',...(status===206?{'Content-Range':`bytes ${offset}-${offset+length-1}/${head!.size}`}:{})}});
}catch(e){return fail(e)}}
