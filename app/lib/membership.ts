import {one,run,stmt,DB,demand,community,profile,notify,log,text} from './server';
export async function membershipWrite(b:any,user:string){
 if(!['requestJoin','cancelJoinRequest','approveJoin','rejectJoin'].includes(b.action))return null;
 const c=await one('SELECT * FROM communities WHERE id=?',b.id);demand(c,'Community not found.',404);
 if(b.action==='cancelJoinRequest'){await run('DELETE FROM join_requests WHERE community=? AND user=?',c.id,user);return {ok:true}}
 if(b.action==='requestJoin'){
  demand(c.visibility!=='public','This community is public. Use Join instead.');
  demand(c.owner!==user&&!await one('SELECT 1 FROM members WHERE community=? AND user=?',c.id,user),'You are already a member.');
  demand(!await one('SELECT 1 FROM bans WHERE community=? AND user=?',c.id,user),'You cannot join this community.',403);
  demand(!await one('SELECT 1 FROM invitations WHERE community=? AND user=?',c.id,user),'You already have an invitation. Accept it to join.');
  const existing=await one('SELECT * FROM join_requests WHERE community=? AND user=?',c.id,user);
  demand(!existing,'A request already exists. Cancel it before submitting another.');
  await run("INSERT INTO join_requests(community,user,message,status,created) VALUES(?,?,?,'pending',?)",c.id,user,text(b.message,500),Date.now());
  await notify(c.owner,'A join request is waiting in c/'+c.name+'.',null,c.id);return {ok:true};
 }
 await community(c.id,user,false,true);
 const request=await one("SELECT 1 FROM join_requests WHERE community=? AND user=? AND status='pending'",c.id,b.target);demand(request,'This request is no longer pending.',409);
 await profile(b.target);
 if(b.action==='approveJoin'){
  demand(!await one('SELECT 1 FROM bans WHERE community=? AND user=?',c.id,b.target)&&!await one('SELECT 1 FROM site_bans WHERE user=?',b.target),'Unban this account before approving it.',403);
  await DB().batch([stmt('INSERT OR IGNORE INTO members VALUES(?,?)',c.id,b.target),stmt("UPDATE join_requests SET status='approved' WHERE community=? AND user=?",c.id,b.target),stmt('DELETE FROM invitations WHERE community=? AND user=?',c.id,b.target)]);
  await notify(b.target,'Your request to join c/'+c.name+' was approved.',null,c.id);
 }else{await run("UPDATE join_requests SET status='rejected' WHERE community=? AND user=?",c.id,b.target);await notify(b.target,'Your request to join c/'+c.name+' was declined.')}
 await log(c.id,user,b.action+' · '+b.target);return {ok:true};
}
