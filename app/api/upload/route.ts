import {origin,identity,profile,community,canChat,uid,run,bucket,json,fail,demand,platformAccess} from '../../lib/server';
export async function POST(req:Request){try{
origin(req);const user=await identity(true);await profile(user);
const q=new URL(req.url).searchParams,scope=q.get('scope')||'',target=q.get('target')||'';
demand(['post','chat','avatar','branding','report','donation'].includes(scope),'Invalid upload destination.');
if(scope==='donation')await platformAccess(user);
if(scope==='post')await community(target,user,true);
if(scope==='branding')await community(target,user,false,true);
if(scope==='chat')await canChat(user,target);
const mime=(req.headers.get('content-type')||'').split(';')[0],video=mime.startsWith('video/');
demand(['image/jpeg','image/png','image/webp','image/gif',...(scope==='post'?['video/mp4','video/webm']:[])].includes(mime),scope==='chat'?'Chats allow text and images only. No video or audio.':'Use PNG, JPEG, GIF, WebP, MP4 or WebM.');
const limit=video?25*1024*1024:5*1024*1024;
const length=Number(req.headers.get('content-length'));demand(length>0&&length<=limit,video?'Video limit is 25 MB.':'Image limit is 5 MB.',413);
const reader=req.body?.getReader();demand(reader,'Missing file.',400);const chunks:Uint8Array[]=[];let total=0;
try{while(true){const {value,done}=await reader!.read();if(done)break;total+=value.byteLength;if(total>limit){await reader!.cancel();demand(false,'File is too large.',413)}chunks.push(value)}}finally{reader!.releaseLock()}
demand(total===length,'Invalid file size.',413);const bytes=new Uint8Array(total);let position=0;for(const chunk of chunks){bytes.set(chunk,position);position+=chunk.byteLength}
const head=String.fromCharCode(...bytes.slice(0,16));const valid=mime==='image/png'?bytes[0]===137&&head.slice(1,4)==='PNG':mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/gif'?head.startsWith('GIF8'):mime==='image/webp'?head.startsWith('RIFF')&&head.slice(8,12)==='WEBP':mime==='video/mp4'?head.slice(4,8)==='ftyp':bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163;
demand(valid,'The file does not match its format.');
const id=uid();await bucket().put(id,bytes,{httpMetadata:{contentType:mime}});
try{await run('INSERT INTO media VALUES(?,?,?,?,?,?,?,?)',id,user,scope,['post','branding'].includes(scope)?target:null,scope==='chat'?target:null,mime,length,Date.now())}catch(e){await bucket().delete(id);throw e}
return json({id,mime,url:'/api/image/'+id});
}catch(e){return fail(e)}}
