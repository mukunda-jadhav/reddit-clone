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
 demand(m,'Legacy media must be migrated before it can be served.',404);
 const range=req.headers.get('range');
 if(range)demand(/^bytes=(\d*)-(\d*)$/.test(range)&&range!=='bytes=-','Invalid range.',416);
 const response=await bucket().get(id,m.mime,range||undefined);
 const headers=new Headers({'Content-Type':m.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Accept-Ranges':'bytes'});
 for(const key of ['content-length','content-range']){const value=response.headers.get(key);if(value)headers.set(key,value)}
 return new Response(response.body,{status:response.status,headers});
}catch(e){return fail(e)}}
