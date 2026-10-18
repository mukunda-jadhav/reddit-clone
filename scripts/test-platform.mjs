// Isolated API tests: real SQL migrations + handlers; only identity/storage adapters are mocked.
// This harness is not imported by the application and is never shipped in the Worker.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateKeyPair,SignJWT,createLocalJWKSet,exportJWK} from 'jose';
const tmp=await mkdtemp(path.join(tmpdir(),'freespace-tests-'));
const db=new DatabaseSync(':memory:');db.function('pow',Math.pow);
for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())db.exec(await readFile('drizzle/'+f,'utf8'));
function prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}}
const objects=new Map();globalThis.__testEnv={DB:{prepare,async batch(stmts){db.exec('BEGIN');try{const r=await Promise.all(stmts.map(s=>s.run()));db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}},BUCKET:{async put(id,bytes,opts){objects.set(id,{bytes,httpMetadata:opts.httpMetadata})},async delete(id){objects.delete(id)},async head(id){const o=objects.get(id);return o?{size:o.bytes.length,httpMetadata:o.httpMetadata}:null},async get(id,opts){const o=objects.get(id);return o?{body:opts.range?o.bytes.slice(opts.range.offset,opts.range.offset+opts.range.length):o.bytes}:null}}};
let count=0;
try{
 await build({stdin:{contents:"export * as config from './app/api/auth/config/route.ts';export * as forum from './app/api/forum/route.ts';export * as upload from './app/api/upload/route.ts';export * as media from './app/api/image/[id]/route.ts';export {verifyFirebaseToken} from './app/lib/token.ts';",resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:path.join(tmp,'handlers.mjs'),plugins:[{name:'isolated-adapters',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'mock'}));b.onResolve({filter:/^\.\/auth$/},a=>a.importer.endsWith('server.ts')?{path:'auth',namespace:'mock'}:null);b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:a.path==='env'?'export const env=globalThis.__testEnv;':'export async function authenticatedUser(){return globalThis.__testUser||null}'}))}}]});
 const api=await import(pathToFileURL(path.join(tmp,'handlers.mjs')));
 const base='https://freespace.test',S='super',O='owner',M='member',X='outsider',D='moderator';
 function who(id){globalThis.__testUser=id?{id,email:id===S?'mukundjadhav1907@gmail.com':id+'@example.test'}:null}
 async function request(id,url='/api/forum',body,status=200,extra={}){who(id);const req=new Request(base+url,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...extra},body:body?JSON.stringify(body):undefined});const res=body?await api.forum.POST(req):await api.forum.GET(req);const d=await res.json();assert.equal(res.status,status,JSON.stringify({url,body,d}));count++;return d}
 const act=(u,b,status)=>request(u,'/api/forum',b,status);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=','base64');
 async function upload(u,scope,target='',status=200,mime='image/png'){who(u);const req=new Request(base+'/api/upload?scope='+scope+'&target='+target,{method:'POST',headers:{Origin:base,'Content-Type':mime,'Content-Length':String(png.length)},body:png});const res=await api.upload.POST(req);const d=await res.json();assert.equal(res.status,status,JSON.stringify(d));count++;return d}
 async function media(u,id,status=200){who(u);const r=await api.media.GET(new Request(base+'/api/image/'+id),{params:Promise.resolve({id})});assert.equal(r.status,status);count++;return r}
 for(const u of [S,O,M,X,D])await act(u,{action:'profile',name:'test_'+u,bio:'',allowChat:true});
 assert.equal((await request(S)).role,'superadmin');count++;
 assert.equal((await request(O)).role,'member');count++;
 const c=(await act(O,{action:'community',name:'private_test',description:'Private',visibility:'private'})).id;
 const locked=await request(X,'/api/forum?community='+c);assert.equal(locked.posts.length,0);const preview=locked.communities.find(x=>x.id===c);assert.equal(preview.canAccess,false);assert.equal(preview.rules,undefined);assert.equal(preview.owner,undefined);count+=4;
 await request(S,'/api/forum?community='+c);
 assert.equal(db.prepare('SELECT count(*) AS n FROM members WHERE community=? AND user=?').get(c,S).n,0);count++;
 assert.equal(db.prepare("SELECT count(*) AS n FROM platform_log WHERE action='Reviewed private community'").get().n,1);count++;
 await request(S,'/api/forum?mode=admin&id='+c);
 for(const u of [O,M,X])await request(u,'/api/forum?mode=platform',undefined,403);
 await act(O,{action:'invite',id:c,target:M});await act(M,{action:'join',id:c,join:true});
 const image=await upload(M,'post',c);const p=(await act(M,{action:'post',community:c,title:'Private photo',kind:'image',media:image.id})).id;
 await media(S,image.id);await media(X,image.id,404);
 await request(S,'/api/forum?mode=post&id='+p);
 await act(S,{action:'comment',id:p,body:'Super admin can participate'});
 await act(X,{action:'platformRole',target:X,role:'superadmin'},403);
 await act(S,{action:'platformRole',target:D,role:'moderator'});
 await request(D,'/api/forum?mode=platform');
 assert.equal((await request(D,'/api/forum?community='+c)).posts.length,0);count++;
 await act(D,{action:'siteBan',target:M,reason:'Bad'},403);
 await upload(O,'donation','',403);
 const qr=await upload(D,'donation');await media(X,qr.id,404);
 await act(D,{action:'donationSettings',qr:qr.id,note:'Support Freespace',enabled:true});
 await media('',qr.id);assert.equal((await request(X)).donation.enabled,1);count++;
 await act(O,{action:'donationSettings',qr:qr.id,enabled:false},403);
 await act(S,{action:'donationSettings',qr:qr.id,note:'Thank you',enabled:false});await media(X,qr.id,404);
 const ev=await upload(O,'report');await media(X,ev.id,404);
 await act(O,{action:'reportUser',post:p,reason:'Repeated abusive replies'},400);
 await act(O,{action:'reportUser',post:p,evidence:ev.id,reason:'short'},400);
 await act(X,{action:'reportUser',post:p,evidence:ev.id,reason:'Fabricated report'},404);
 await act(O,{action:'reportUser',post:p,evidence:ev.id,reason:'Repeated abusive replies'});
 const r=db.prepare('SELECT * FROM user_reports').get();
 await media(M,ev.id,404);await media(X,ev.id,404);await media(D,ev.id,404);await media(O,ev.id);await media(S,ev.id);
 await act(O,{action:'reportUser',post:p,evidence:ev.id,reason:'Reusing screenshot'},400);
 await act(X,{action:'resolveUserReport',report:r.id,status:'dismissed'},403);
 await act(O,{action:'ban',id:c,target:M},400);assert(db.prepare('SELECT 1 FROM members WHERE community=? AND user=?').get(c,M));count++;
 await act(O,{action:'ban',id:c,target:M,reason:'Abusive replies after warning'});
 await act(M,{action:'join',id:c,join:true},403);
 assert.equal((await request(M,'/api/forum?community='+c)).posts.length,0);count++;
 await act(O,{action:'resolveUserReport',report:r.id,status:'actioned'});
 await act(O,{action:'unban',id:c,target:M});await act(O,{action:'invite',id:c,target:M});await act(M,{action:'join',id:c,join:true});
 const chat=await upload(O,'chat',M);await act(O,{action:'message',recipient:M,body:'Private chat',media:chat.id});await media(M,chat.id);await media(S,chat.id,404);
 await upload(O,'chat',M,400,'audio/webm');await upload(O,'chat',M,400,'video/mp4');
 await act(S,{action:'siteBan',target:M},400);await act(S,{action:'siteBan',target:M,reason:'Reviewed harassment evidence'});
 await request(M,'/api/forum',undefined,403);await act(M,{action:'profile',name:'renamed'},403);await upload(M,'avatar','',403);await media(M,chat.id,403);
 await act(S,{action:'siteUnban',target:M});await request(M);
 await act(S,{action:'siteBan',target:S,reason:'Self'},400);
 await act(S,{action:'platformRole',target:X,role:'superadmin'},400);
 await act(S,{action:'platformRole',target:D,role:'member'});await request(D,'/api/forum?mode=platform',undefined,403);
 await request('','/api/forum',{action:'profile',name:'forged'},401,{'oai-authenticated-user-id':S,'oai-authenticated-user-email':'mukundjadhav1907@gmail.com'});
 // Requests do not confer private access until an administrator approves.
 const reqCommunity=(await act(O,{action:'community',name:'request_test',description:'Discoverable description',visibility:'private'})).id;
 await act(X,{action:'requestJoin',id:reqCommunity,message:'I would like to join'});
 await act(X,{action:'requestJoin',id:reqCommunity},400);
 assert.equal((await request(X)).communities.find(c=>c.id===reqCommunity).requestStatus,'pending');count++;
 await act(X,{action:'post',community:reqCommunity,title:'No access yet',kind:'text'},404);
 await act(M,{action:'approveJoin',id:reqCommunity,target:X},403);
 const queue=await request(O,'/api/forum?mode=admin&id='+reqCommunity);assert.equal(queue.requests[0].user,X);count++;
 await act(O,{action:'rejectJoin',id:reqCommunity,target:X});
 assert.equal((await request(X)).communities.find(c=>c.id===reqCommunity).requestStatus,'rejected');count++;
 await act(X,{action:'cancelJoinRequest',id:reqCommunity});await act(X,{action:'requestJoin',id:reqCommunity});
 await act(S,{action:'approveJoin',id:reqCommunity,target:X});
 await act(O,{action:'approveJoin',id:reqCommunity,target:X},409);
 assert((await request(X)).communities.find(c=>c.id===reqCommunity).canAccess);count++;
 const xp=(await act(X,{action:'post',community:reqCommunity,title:'Approved post',kind:'text'})).id;
 await act(X,{action:'requestJoin',id:reqCommunity},400);
 await act(S,{action:'editPost',id:xp,title:'Reviewed title',kind:'text'});
 await act(S,{action:'pin',id:xp,value:true});await act(S,{action:'lock',id:xp,value:true});
 await act(X,{action:'comment',id:xp,body:'Locked'},403);
 await act(S,{action:'comment',id:xp,body:'Admin response'});
 const comment=(await request(S,'/api/forum?mode=post&id='+xp)).comments[0];
 await act(S,{action:'editComment',id:comment.id,body:'Updated admin response'});
 await act(S,{action:'deleteComment',id:comment.id});
 const logo=await upload(O,'branding',reqCommunity);
 await act(O,{action:'settings',id:reqCommunity,visibility:'private',description:'A private group',icon:logo.id});
 await act(S,{action:'settings',id:reqCommunity,visibility:'private',description:'Updated by platform',icon:logo.id});
 await act(O,{action:'settings',id:reqCommunity,visibility:'private',description:'Updated by owner',icon:logo.id});
 await act(M,{action:'settings',id:reqCommunity,visibility:'public'},403);
 await act(S,{action:'ban',id:reqCommunity,target:O,reason:'Owner needs transfer first'},400);
 await act(O,{action:'ban',id:reqCommunity,target:S,reason:'Cannot ban super admin'},403);
 await act(S,{action:'deletePost',id:xp});
 await act(M,{action:'requestJoin',id:reqCommunity});await act(S,{action:'invite',id:reqCommunity,target:M});
 await act(M,{action:'join',id:reqCommunity,join:true});
 assert.equal(db.prepare('SELECT 1 FROM join_requests WHERE community=? AND user=?').get(reqCommunity,M),undefined);count++;
 await act(S,{action:'ban',id:reqCommunity,target:M,reason:'Repeated rule violation'});
 await act(M,{action:'requestJoin',id:reqCommunity},403);
 await act(M,{action:'deleteAccount',confirm:'DELETE'});await act(M,{action:'profile',name:'recreated_member'});
 await act(M,{action:'requestJoin',id:reqCommunity},403);
 await act(S,{action:'unban',id:reqCommunity,target:M});await act(M,{action:'requestJoin',id:reqCommunity});
 await act(M,{action:'cancelJoinRequest',id:reqCommunity});
 assert.equal(db.prepare('SELECT 1 FROM join_requests WHERE community=? AND user=?').get(reqCommunity,M),undefined);count++;
 await act(S,{action:'deleteCommunity',id:reqCommunity,confirm:'wrong'},400);
 await act(S,{action:'deleteCommunity',id:reqCommunity,confirm:'request_test'});
 assert.equal(db.prepare('SELECT 1 FROM communities WHERE id=?').get(reqCommunity),undefined);count++;
 // Runtime config exposes only public Firebase keys, never unrelated environment values.
 Object.assign(globalThis.__testEnv,{FIREBASE_API_KEY:'public-key',FIREBASE_AUTH_DOMAIN:'demo.firebaseapp.com',FIREBASE_PROJECT_ID:'demo',FIREBASE_APP_ID:'web:demo',PRIVATE_SECRET:'must-not-leak'});
 const config=await (await api.config.GET()).json();assert.deepEqual(config,{apiKey:'public-key',authDomain:'demo.firebaseapp.com',projectId:'demo',appId:'web:demo'});count++;
 // Cryptographic verification: correct signatures do not excuse wrong project/provider/claims.
 const pair=await generateKeyPair('RS256'),jwk=await exportJWK(pair.publicKey);jwk.kid='test';const keyset=createLocalJWKSet({keys:[jwk]});const now=Math.floor(Date.now()/1000);
 const claims={sub:'google-user',email:'test@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:now-10,iat:now,exp:now+300,aud:'test-project',iss:'https://securetoken.google.com/test-project'};
 const sign=(c,key=pair.privateKey)=>new SignJWT(c).setProtectedHeader({alg:'RS256',kid:'test'}).sign(key);
 assert.equal((await api.verifyFirebaseToken(await sign(claims),'test-project',keyset)).id,'firebase:google-user');count++;
 for(const changes of [{aud:'other'},{iss:'https://evil.test'},{email_verified:false},{firebase:{sign_in_provider:'password'}},{exp:now-60},{iat:now+60},{auth_time:now+60},{sub:''}]){await assert.rejects(()=>sign({...claims,...changes}).then(t=>api.verifyFirebaseToken(t,'test-project',keyset)));count++}
 const other=await generateKeyPair('RS256');await assert.rejects(()=>sign(claims,other.privateKey).then(t=>api.verifyFirebaseToken(t,'test-project',keyset)));count++;
 console.log(`PASS ${count} Freespace checks: isolated role, report evidence, donation permissions, community/site bans, private-review audit, chat isolation, Firebase signatures and claims.`);
}finally{db.close();await rm(tmp,{recursive:true,force:true})}
