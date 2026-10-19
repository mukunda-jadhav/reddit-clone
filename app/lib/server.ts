import {database} from './database';
import {storage,StorageFailure} from './storage';
import {authenticatedUser} from './auth';
import {SUPER_ADMIN_EMAIL} from './firebase-config';
export const DB=()=>database;
export const bucket=()=>storage;
export const stmt=(sql:string,...args:any[])=>DB().prepare(sql).bind(...args);
export const one=(sql:string,...args:any[]):Promise<any>=>stmt(sql,...args).first();
export const all=async(sql:string,...args:any[]):Promise<any[]> =>(await stmt(sql,...args).all()).results;
export const run=(sql:string,...args:any[])=>stmt(sql,...args).run();
export const uid=()=>crypto.randomUUID();
export const text=(v:any,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
export class Failure extends Error {constructor(message:string,public status=400){super(message)}}
export const demand=(test:any,message:string,status=400)=>{if(!test)throw new Failure(message,status)};
export const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const fail=(e:any)=>json({error:e instanceof Failure||e instanceof StorageFailure?e.message:(e?.code==='23505'||String(e?.message).includes('UNIQUE'))?'That name is already taken.':'The request failed. Please try again.'},e instanceof Failure||e instanceof StorageFailure?e.status:400);
export async function identity(required=false){const u=await authenticatedUser();if(required)demand(u,'Sign in with Google to continue.',401);if(!u)return '';
if(u.email===SUPER_ADMIN_EMAIL)await run("INSERT INTO platform_roles(user,role) VALUES(?,'superadmin') ON CONFLICT(user) DO UPDATE SET role='superadmin'",u.id);
const ban=await one('SELECT reason FROM site_bans WHERE user=?',u.id);demand(!ban,'Your Freespace account is banned. '+(ban?.reason||''),403);return u.id}
export async function role(user:string){return (await one('SELECT role FROM platform_roles WHERE user=?',user))?.role||'member'}
export async function platformAccess(user:string,superOnly=false){const r=await role(user);demand(r==='superadmin'||(!superOnly&&r==='moderator'),'Platform permission required.',403);return r}
export const audit=(actor:string,action:string,target:string)=>run('INSERT INTO platform_log VALUES(?,?,?,?,?)',uid(),actor,action,target,Date.now());
export async function donation(){return await one("SELECT qr,note,enabled FROM site_settings WHERE id='donations'")||{qr:null,note:'',enabled:0}}
export function origin(req:Request){const expected=process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL||new URL(req.url).origin;demand(req.headers.get('origin')===new URL(expected).origin,'Invalid request origin.',403)}
export async function profile(user:string){const p=await one('SELECT * FROM profiles WHERE id=?',user);demand(p,'Create your profile first.');return p}
export const visibleSQL=(alias='c',superAdmin=false)=>superAdmin?'(1=1 OR ? IS NULL OR ? IS NULL)':`(${alias}.visibility<>'private' OR ${alias}.owner=? OR EXISTS(SELECT 1 FROM members mm WHERE mm.community=${alias}.id AND mm.user=?))`;
export async function community(id:string,user:string,write=false,admin=false){
const c=await one('SELECT * FROM communities WHERE id=?',id);demand(c,'Community not found.',404);
const superAdmin=(await role(user))==='superadmin';
if(admin){demand(c.owner===user||superAdmin,'Only the community owner or super admin can do that.',403);if(superAdmin&&c.owner!==user)await audit(user,'Accessed community administration',id);return c}
const member=await one('SELECT 1 FROM members WHERE community=? AND user=?',id,user);

if(superAdmin&&c.owner!==user&&!member&&c.visibility==='private')await audit(user,'Reviewed private community',id);
demand(c.visibility!=='private'||c.owner===user||member||superAdmin,'Community not found.',404);
if(write){demand(user,'Sign in to continue.',401);demand(superAdmin||!await one('SELECT 1 FROM bans WHERE community=? AND user=?',id,user),'You cannot participate in this community.',403)}
return c;
}
export async function post(id:string,user:string,write=false){const p=await one('SELECT * FROM posts WHERE id=?',id);demand(p,'Post not found.',404);const c=await community(p.community,user,write);return {p,c}}
export async function canChat(user:string,target:string){demand(user!==target,'Choose another person.');const p=await one('SELECT * FROM profiles WHERE id=?',target);demand(p,'User not found.',404);demand(p.allow_chat,'This person is not accepting messages.',403);demand(!await one('SELECT 1 FROM blocks WHERE (user=? AND target=?) OR (user=? AND target=?)',user,target,target,user),'Messaging is unavailable between these accounts.',403)}
export async function notify(user:string,message:string,postId:string|null=null,communityId:string|null=null){if(user)await run('INSERT INTO notifications(id,user,text,post,community,created) VALUES(?,?,?,?,?,?)',uid(),user,message,postId,communityId,Date.now())}
export async function log(c:string,user:string,action:string){await run('INSERT INTO modlog VALUES(?,?,?,?,?)',uid(),c,user,action,Date.now());if(await role(user)==='superadmin')await audit(user,action,c)}
export async function checkMedia(id:any,user:string,scope:string,target?:string){
if(!id)return null;const m=await one('SELECT * FROM media WHERE id=?',id);let sharedBrand=false;if(scope==='branding'&&m?.scope==='branding'&&m.community===target){const c=await community(target!,user,false,true);sharedBrand=c.icon===id||c.banner===id}demand(m&&(m.owner===user||sharedBrand)&&m.scope===scope,'Invalid attachment.');
if(scope==='post')demand(m.community===target,'Attachment belongs to another community.');
if(scope==='chat')demand(m.recipient===target&&m.mime.startsWith('image/'),'Chats allow images only.');
if(scope==='branding')demand(m.community===target,'Attachment belongs to another community.');
return m;
}
export async function deleteMedia(ids:string[]){for(const id of ids.filter(Boolean)){await bucket().delete(id);await run('DELETE FROM media WHERE id=?',id)}}
export async function deletePost(id:string){
const p=await one('SELECT * FROM posts WHERE id=?',id);if(!p)return;
await DB().batch([
stmt('DELETE FROM comment_votes WHERE comment IN(SELECT id FROM comments WHERE post=?)',id),
...['comments','votes','saved','hidden','poll_votes','reports','notifications'].map(t=>stmt('DELETE FROM '+t+' WHERE post=?',id)),
stmt('DELETE FROM posts WHERE id=?',id)]);
await deleteMedia([p.image,p.media]);
}
export async function deleteCommunity(id:string){const ps=await all('SELECT id FROM posts WHERE community=?',id);for(const p of ps)await deletePost(p.id);await run('UPDATE user_reports SET community=NULL,post=NULL WHERE community=?',id);const media=await all('SELECT id FROM media WHERE community=?',id);await deleteMedia(media.map(m=>m.id));await DB().batch([...['members','bans','invitations','join_requests','modlog','notifications'].map(t=>stmt('DELETE FROM '+t+' WHERE community=?',id)),stmt('DELETE FROM communities WHERE id=?',id)])}

