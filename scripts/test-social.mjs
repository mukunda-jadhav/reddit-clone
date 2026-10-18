import assert from 'node:assert/strict';
// Only the local built Worker accepts these test identity headers directly.
// Production identity is supplied and validated by the Sites gateway.
const base='http://127.0.0.1:5180',suffix=Date.now(),A='qa_owner_'+suffix,B='qa_member_'+suffix,C='qa_outsider_'+suffix;
let checks=0;
async function localFetch(url,options){for(let attempt=0;attempt<3;attempt++){const r=await fetch(url,options);if(r.status!==503||attempt===2)return r;await r.text();await new Promise(resolve=>setTimeout(resolve,150));}}
function headers(user){return user?{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@sites.test'}:{}}
async function request(user,path='',body,expected=200){const r=await localFetch(base+'/api/forum'+path,{method:body?'POST':'GET',headers:{...headers(user),Origin:base,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const raw=await r.text();assert.equal(r.status,expected,path+' '+JSON.stringify(body)+' '+raw);checks++;return raw?JSON.parse(raw):null}
const act=(u,b,s)=>request(u,'',b,s),read=(u,p='')=>request(u,p);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG3sAAAAASUVORK5CYII=','base64');
const mp4=Buffer.from([0,0,0,24,102,116,121,112,105,115,111,109,0,0,0,0,105,115,111,109,109,112,52,50]);
async function upload(u,scope,target,mime,bytes=png,expected=200){const r=await localFetch(base+'/api/upload?scope='+scope+'&target='+target,{method:'POST',headers:{...headers(u),Origin:base,'Content-Type':mime},body:bytes});const d=await r.json();assert.equal(r.status,expected,JSON.stringify(d));checks++;return d}
async function media(u,id,expected=200,range){const r=await localFetch(base+'/api/image/'+id,{headers:{...headers(u),...(range?{Range:range}:{})}});assert.equal(r.status,expected);checks++;return r}
const owned=[];
try{
await act('',{action:'community',name:'invalid'},401);
for(const u of [A,B,C])await act(u,{action:'profile',name:u.replace('qa_',''),bio:'Disposable local test profile',allowChat:true});
const make=async visibility=>{const name=visibility+'_'+suffix;const r=await act(A,{action:'community',name,description:'Private local QA data',visibility});owned.push({id:r.id,name});return r.id};
const pub=await make('public'),priv=await make('private'),restricted=await make('restricted');
assert(!(await read(C)).communities.some(c=>c.id===priv));checks++;
await request(C,'?community='+priv,undefined,404);
await request(C,'?mode=admin&id='+pub,undefined,403);
for(const action of ['settings','deleteCommunity','invite','ban','transfer'])await act(C,{action,id:pub,visibility:'public',confirm:'x'},403);
await act(B,{action:'join',id:priv,join:true},403);
await act(A,{action:'invite',id:priv,target:B});
assert((await read(B)).invitations.some(i=>i.id===priv));checks++;
await act(B,{action:'join',id:priv,join:true});
const im=await upload(B,'post',priv,'image/png');
const privatePost=await act(B,{action:'post',community:priv,title:'Private image',body:'secret',kind:'image',media:im.id});
await media(A,im.id);await media(B,im.id);await media(C,im.id,404);
await request(C,'?mode=post&id='+privatePost.id,undefined,404);
await act(C,{action:'vote',id:privatePost.id,value:1},404);
await act(B,{action:'post',community:pub,title:'Private crosspost',kind:'crosspost',crosspost:privatePost.id},403);
await act(A,{action:'removeMember',id:priv,target:B});
await media(B,im.id,404);
await request(B,'?mode=post&id='+privatePost.id,undefined,404);
await act(A,{action:'invite',id:priv,target:B});await act(B,{action:'join',id:priv,join:true});
await upload(B,'chat',A,'video/mp4',mp4,400);
await upload(B,'chat',A,'audio/webm',mp4,400);
await upload(B,'post',pub,'image/png',Buffer.from('not an image'),400);
const video=await upload(B,'post',pub,'video/mp4',mp4);
const videoPost=await act(B,{action:'post',community:pub,title:'Video transport test',kind:'video',media:video.id});
const part=await media(C,video.id,206,'bytes=0-7');assert.equal((await part.arrayBuffer()).byteLength,8);checks++;
await act(C,{action:'deletePost',id:videoPost.id},403);
await act(C,{action:'pin',id:videoPost.id,value:true},403);
await act(A,{action:'pin',id:videoPost.id,value:true});
await act(B,{action:'editPost',id:videoPost.id,title:'Edited video',kind:'video',media:video.id,body:'Updated',flair:'Showcase'});
await act(C,{action:'editPost',id:videoPost.id,title:'Hacked',kind:'video'},403);
await act(C,{action:'comment',id:videoPost.id,body:'First comment'});
let detail=await read(C,'?mode=post&id='+videoPost.id);const comment=detail.comments[0];
await act(B,{action:'comment',id:videoPost.id,parent:comment.id,body:'Nested reply'});
await act(B,{action:'commentVote',id:comment.id,value:1});
await act(B,{action:'commentVote',id:comment.id,value:1});
detail=await read(C,'?mode=post&id='+videoPost.id);assert.equal(detail.comments[0].score,1);assert.equal(detail.comments[1].parent,comment.id);checks+=2;
await act(B,{action:'editComment',id:comment.id,body:'Not mine'},403);
await act(C,{action:'editComment',id:comment.id,body:'Edited comment'});
await act(A,{action:'lock',id:videoPost.id,value:true});
await act(B,{action:'comment',id:videoPost.id,body:'Locked'},403);
await act(A,{action:'lock',id:videoPost.id,value:false});
await act(A,{action:'deleteComment',id:comment.id});
await act(C,{action:'save',id:videoPost.id,value:true});
assert((await read(C,'?view=saved')).posts.some(p=>p.id===videoPost.id));checks++;
await act(C,{action:'hide',id:videoPost.id,value:true});
assert(!(await read(C)).posts.some(p=>p.id===videoPost.id));checks++;
assert((await read(C,'?view=hidden')).posts.some(p=>p.id===videoPost.id));checks++;
await act(C,{action:'hide',id:videoPost.id,value:false});
const poll=await act(B,{action:'post',community:pub,title:'Pick one',kind:'poll',choices:['One','Two'],days:1});
await act(C,{action:'pollVote',id:poll.id,choice:1});
await act(C,{action:'pollVote',id:poll.id,choice:0});
assert.equal((await read(C,'?mode=post&id='+poll.id)).pollVotes[0].count,1);checks++;
await read(C,'?sort=hot');await read(C,'?sort=top');
await act(C,{action:'report',id:videoPost.id,reason:'QA report'});
assert((await read(A,'?mode=admin&id='+pub)).reports.length===1);checks++;
await act(A,{action:'ban',id:pub,target:C});
await act(C,{action:'post',community:pub,title:'Banned attempt',kind:'text'},403);
await act(A,{action:'unban',id:pub,target:C});
await act(C,{action:'post',community:restricted,title:'Unapproved',kind:'text'},403);
await act(A,{action:'invite',id:restricted,target:C});await act(C,{action:'join',id:restricted,join:true});
await act(C,{action:'post',community:restricted,title:'Approved',kind:'text'});
const chatImage=await upload(B,'chat',C,'image/png');
await media(C,chatImage.id,404);
const message=await act(B,{action:'message',recipient:C,body:'Private message',media:chatImage.id});
await media(C,chatImage.id);await media(A,chatImage.id,404);
assert.equal((await read(A,'?mode=chat&id='+B)).messages.length,0);checks++;
assert.equal((await read(C,'?mode=chat&id='+B)).messages.length,1);checks++;
await act(A,{action:'deleteMessage',id:message.id},403);
await act(C,{action:'readChat',id:B});
await act(C,{action:'block',id:B,value:true});
await act(B,{action:'message',recipient:C,body:'Blocked'},403);
await act(C,{action:'block',id:B,value:false});
await act(B,{action:'message',recipient:C,body:'Unblocked'});
await act(B,{action:'deleteMessage',id:message.id});await media(C,chatImage.id,404);
await act(C,{action:'follow',id:B,value:true});
assert((await read(C,'?mode=profile&id='+B)).following);checks++;
await act(A,{action:'deleteAccount',confirm:'DELETE'},400);
await act(B,{action:'join',id:pub,join:true});
await act(A,{action:'transfer',id:pub,target:B});
await act(A,{action:'deleteCommunity',id:pub,confirm:owned[0].name},403);
await act(B,{action:'transfer',id:pub,target:A});
await act(A,{action:'deletePost',id:videoPost.id});await media(C,video.id,404);
console.log('PASS '+checks+' checks: owner-only administration, private-community and attachment isolation, invitations and revocation, restricted posting, moderation, nested replies, votes, saves/hides, polls, video upload/ranges, chat confidentiality, no audio/video chat, blocking, ownership transfer, and deletion.');
}finally{
for(const c of owned)try{await act(A,{action:'deleteCommunity',id:c.id,confirm:c.name})}catch(e){console.error('Cleanup community:',e.message)}
for(const u of [A,B,C])try{await act(u,{action:'deleteAccount',confirm:'DELETE'})}catch(e){console.error('Cleanup profile:',e.message)}
}

