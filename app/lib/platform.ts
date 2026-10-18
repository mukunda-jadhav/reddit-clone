import {all,one,run,DB,stmt,uid,text,demand,community,post,checkMedia,platformAccess,role,audit,notify,donation,log} from './server';
export async function platformWrite(b:any,user:string){
 const a=b.action;
 if(a==='donationSettings'){
  await platformAccess(user);const old=await donation();
  if(b.qr!==old.qr)await checkMedia(b.qr,user,'donation');
  demand(!b.enabled||b.qr,'Upload a donation QR before showing it.');
  await run("INSERT INTO site_settings(id,qr,note,enabled) VALUES('donations',?,?,?) ON CONFLICT(id) DO UPDATE SET qr=excluded.qr,note=excluded.note,enabled=excluded.enabled",b.qr||null,text(b.note,500),b.enabled?1:0);
  await audit(user,b.enabled?'Published donation panel':'Hid donation panel','donations');return {ok:true};
 }
 if(['siteBan','siteUnban','platformRole'].includes(a)){
  await platformAccess(user,true);demand(b.target!==user&&await one('SELECT 1 FROM profiles WHERE id=?',b.target),'Choose another user.');
  demand((await role(b.target))!=='superadmin','The super admin cannot be changed here.',403);
  if(a==='siteBan'){demand(text(b.reason,500),'Give a reason for the website ban.');await run('INSERT INTO site_bans VALUES(?,?,?,?) ON CONFLICT(user) DO UPDATE SET reason=excluded.reason,actor=excluded.actor,created=excluded.created',b.target,text(b.reason,500),user,Date.now())}
  if(a==='siteUnban')await run('DELETE FROM site_bans WHERE user=?',b.target);
  if(a==='platformRole'){demand(['moderator','member'].includes(b.role),'Choose moderator or member.');await run('INSERT INTO platform_roles VALUES(?,?) ON CONFLICT(user) DO UPDATE SET role=excluded.role',b.target,b.role)}
  await audit(user,a+(a==='platformRole'?' '+b.role:a==='siteBan'?' · '+text(b.reason,500):''),b.target);return {ok:true};
 }
 if(a==='reportUser'){
  let target=text(b.target,200),communityId=text(b.community,100)||null,postId=text(b.post,100)||null;
  if(postId){const found=await post(postId,user);target=found.p.author;communityId=found.c.id}
  if(communityId)await community(communityId,user);
  demand(target&&target!==user&&await one('SELECT 1 FROM profiles WHERE id=?',target),'Choose another user.');
  const reason=text(b.reason,1500);demand(reason.length>=10,'Describe the issue in at least 10 characters.');
  const evidence=await checkMedia(b.evidence,user,'report');demand(evidence&&evidence.mime.startsWith('image/'),'Attach a screenshot.');
  demand(!await one('SELECT 1 FROM user_reports WHERE evidence=?',evidence.id),'Upload a new screenshot for this report.');
  const recent=await one('SELECT count(*) AS n FROM user_reports WHERE reporter=? AND created>?',user,Date.now()-3600000);demand(recent.n<10,'You can submit up to 10 reports per hour.',429);
  await run('INSERT INTO user_reports(id,target,reporter,community,post,reason,evidence,created) VALUES(?,?,?,?,?,?,?,?)',uid(),target,user,communityId,postId,reason,evidence.id,Date.now());
  if(communityId){const c=await one('SELECT owner FROM communities WHERE id=?',communityId);await notify(c.owner,'A user report needs review in your community.',null,communityId)}
  return {ok:true};
 }
 if(a==='resolveUserReport'){
  const r=await one('SELECT * FROM user_reports WHERE id=?',b.report);demand(r,'Report not found.',404);
  if(await role(user)!=='superadmin'){demand(r.community,'Platform permission required.',403);await community(r.community,user,false,true)}
  demand(['dismissed','actioned'].includes(b.status),'Choose a resolution.');
  await run('UPDATE user_reports SET status=? WHERE id=?',b.status,r.id);await audit(user,'Report '+b.status,r.id);if(r.community)await log(r.community,user,'Report '+b.status+' · '+r.id);return {ok:true};
 }
 return null;
}
