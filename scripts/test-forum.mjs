import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173';
let cookie='';
async function action(body,expected=200,extra={}){const r=await fetch(base+'/api/forum',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie,...extra},body:JSON.stringify(body)});const raw=await r.text();assert.equal(r.status,expected,raw);return r.headers.get('content-type')?.includes('json')?JSON.parse(raw):raw;}
async function state(){return (await fetch(base+'/api/forum',{headers:{Cookie:cookie}})).json()}
await action({action:'community',name:'unauthorized'},401);
const login=await fetch(base+'/signin-with-chatgpt?return_to=/',{redirect:'manual'});
cookie=login.headers.get('set-cookie').split(';')[0];
await action({action:'profile',name:'qa_tester',bio:'Local test profile'});
await action({action:'profile',name:'bad name'},400);
await action({action:'profile',name:'qa_tester'},403,{Origin:'https://example.com'});
const c=await action({action:'community',name:'test_'+Date.now(),description:'Local automated test community'});
await action({action:'join',id:c.id,join:false});
assert.equal((await state()).members.length,0);
await action({action:'join',id:c.id,join:true});
await action({action:'post',community:c.id,title:'Local image test',body:'A real database-backed post.',image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG3sAAAAASUVORK5CYII='});
const p=(await state()).posts[0];
assert.equal((await fetch(base+'/api/image/'+p.image)).status,200);
await action({action:'vote',id:p.id,value:1});
await action({action:'vote',id:p.id,value:1});
assert.equal((await state()).posts[0].score,1);
await action({action:'comment',id:p.id,body:'A test reply.'});
assert.equal((await state()).comments.length,1);
await action({action:'profile',name:'qa_tester_edited',bio:'Updated biography'});
assert.equal((await state()).profile.bio,'Updated biography');
await action({action:'deleteAccount'});
const final=await state();
assert.equal(final.profile,null);assert.equal(final.posts.length,0);assert.equal(final.comments.length,0);assert.equal(final.members.length,0);
assert.equal((await fetch(base+'/api/image/'+p.image)).status,404);
console.log('PASS: sign-in, profile creation/editing, validation, CSRF, community creation, join/leave, image upload, posting, idempotent voting, comments, account/content/image deletion.');

