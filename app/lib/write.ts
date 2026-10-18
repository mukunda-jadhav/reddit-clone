import {membershipWrite} from './membership';
import {platformWrite} from './platform';
import {all,one,run,stmt,DB,uid,text,demand,profile,community,post,canChat,notify,log,checkMedia,deletePost,deleteCommunity,deleteMedia,role,audit} from './server';
export async function writeForum(b:any,user:string){
const a=b.action,now=Date.now();
if(a==='profile'){
const name=text(b.name,24);demand(/^[a-zA-Z0-9_]{3,24}$/.test(name),'Username: 3–24 letters, numbers or underscores.');
await checkMedia(b.avatar,user,'avatar');
await run('INSERT INTO profiles(id,name,bio,created,avatar,allow_chat) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,bio=excluded.bio,avatar=excluded.avatar,allow_chat=excluded.allow_chat',user,name,text(b.bio,500),now,b.avatar||null,b.allowChat===false?0:1);return {ok:true};
}
await profile(user);
const superAdmin=(await role(user))==='superadmin';
const membershipResult=await membershipWrite(b,user);if(membershipResult)return membershipResult;
const platformResult=await platformWrite(b,user);if(platformResult)return platformResult;
if(a==='community'){
const name=text(b.name,30).toLowerCase();demand(/^[a-z0-9_]{3,30}$/.test(name),'Community name: 3–30 letters, numbers or underscores.');
demand(text(b.description),'Add a description.');demand(['public','private','restricted'].includes(b.visibility),'Choose a community type.');
const id=uid();await DB().batch([stmt('INSERT INTO communities(id,name,description,owner,created,visibility) VALUES(?,?,?,?,?,?)',id,name,text(b.description),user,now,b.visibility),stmt('INSERT INTO members VALUES(?,?)',id,user)]);return {ok:true,id};
}
if(['settings','deleteCommunity','invite','revokeInvite','removeMember','ban','unban','transfer','resolveReport'].includes(a)){
const c=await community(b.id,user,false,true);
if(a==='settings'){
demand(['public','private','restricted'].includes(b.visibility),'Choose a community type.');
await checkMedia(b.icon,user,'branding',c.id);await checkMedia(b.banner,user,'branding',c.id);
await run('UPDATE communities SET description=?,visibility=?,rules=?,wiki=?,flairs=?,icon=?,banner=? WHERE id=?',text(b.description),b.visibility,text(b.rules,4000),text(b.wiki,20000),text(b.flairs,500),b.icon||null,b.banner||null,c.id);
await log(c.id,user,'Updated community settings');
}
if(a==='deleteCommunity'){demand(b.confirm===c.name,'Type the community name to confirm deletion.');await audit(user,'Deleted community',c.id+' · '+c.name);await deleteCommunity(c.id)}
if(['invite','revokeInvite','removeMember','ban','unban','transfer'].includes(a)){
const target=b.target||((await one('SELECT id FROM profiles WHERE name=?',text(b.username,24)))?.id);demand(target&&await one('SELECT 1 FROM profiles WHERE id=?',target),'User not found.');demand(target!==user,'You cannot perform this action on yourself.');if(['ban','removeMember'].includes(a)){demand(target!==c.owner,'Transfer community ownership before removing its owner.');demand(await role(target)!=='superadmin','The super admin cannot be removed or banned.',403)}
if(a==='invite'){demand(!await one('SELECT 1 FROM bans WHERE community=? AND user=?',c.id,target),'Unban this person before inviting.');await run('INSERT OR IGNORE INTO invitations VALUES(?,?)',c.id,target);await notify(target,'You have a community invitation.')}
if(a==='revokeInvite')await run('DELETE FROM invitations WHERE community=? AND user=?',c.id,target);
if(a==='ban')demand(text(b.reason,500),'Give a reason for the community ban.');
if(a==='removeMember'||a==='ban')await run('DELETE FROM members WHERE community=? AND user=?',c.id,target);
if(a==='ban'){await run('INSERT OR IGNORE INTO bans VALUES(?,?)',c.id,target);await run('DELETE FROM invitations WHERE community=? AND user=?',c.id,target);await run('DELETE FROM join_requests WHERE community=? AND user=?',c.id,target)}
if(a==='unban')await run('DELETE FROM bans WHERE community=? AND user=?',c.id,target);
if(a==='transfer'){demand(await one('SELECT 1 FROM members WHERE community=? AND user=?',c.id,target),'The new owner must be a member.');await DB().batch([stmt('UPDATE communities SET owner=? WHERE id=?',target,c.id),stmt("UPDATE media SET owner=? WHERE community=? AND scope='branding'",target,c.id)])}
await log(c.id,user,a+' · '+target+(a==='ban'?' · '+text(b.reason,500):''));
}
if(a==='resolveReport')await run('DELETE FROM reports WHERE id=? AND post IN(SELECT id FROM posts WHERE community=?)',b.report,c.id);
return {ok:true};
}
if(a==='join'){
const c=await one('SELECT * FROM communities WHERE id=?',b.id);demand(c,'Community not found.',404);
if(b.join){demand(!await one('SELECT 1 FROM bans WHERE community=? AND user=?',c.id,user),'You cannot join this community.',403);demand(c.visibility==='public'||c.owner===user||await one('SELECT 1 FROM invitations WHERE community=? AND user=?',c.id,user),'An owner invitation is required.',403);await DB().batch([stmt('INSERT OR IGNORE INTO members VALUES(?,?)',c.id,user),stmt('DELETE FROM invitations WHERE community=? AND user=?',c.id,user),stmt('DELETE FROM join_requests WHERE community=? AND user=?',c.id,user)])}
else{demand(c.owner!==user,'Transfer ownership or delete the community before leaving.');await run('DELETE FROM members WHERE community=? AND user=?',c.id,user)}
return {ok:true};
}
if(a==='declineInvite'){await run('DELETE FROM invitations WHERE community=? AND user=?',b.id,user);return {ok:true}}
if(a==='post'||a==='editPost'){
let p:any=null;if(a==='editPost'){p=(await post(b.id,user,true)).p;demand(p.author===user||superAdmin,'Only the author or super admin can edit a post.',403)}
const c=await community(p?.community||b.community,user,true);
if(c.visibility==='restricted')demand(superAdmin||c.owner===user||await one('SELECT 1 FROM members WHERE community=? AND user=?',c.id,user),'Approved members can post in this community.',403);
const title=text(b.title,200);demand(title,'Add a title.');let kind=b.kind||'text';demand(['text','image','video','link','poll','crosspost'].includes(kind),'Invalid post type.');
const media=p?.media?await one('SELECT * FROM media WHERE id=?',p.media):p?null:await checkMedia(b.media,user,'post',c.id); if(media&&!p)demand(!await one('SELECT 1 FROM posts WHERE media=?',media.id),'Upload a new attachment for each post.');
if(kind==='image'||kind==='video')demand(media&&media.mime.startsWith(kind+'/'),'Upload the matching image or video.');
if(kind==='link'){try{const url=new URL(b.url);demand(['https:','http:'].includes(url.protocol),'Use an HTTP or HTTPS link.')}catch{demand(false,'Enter a valid HTTP or HTTPS link.')}}
let poll=null;if(kind==='poll'){if(p){demand(p.kind==='poll','Post type cannot change to a poll when editing.');poll=p.poll}else{const choices=Array.isArray(b.choices)?b.choices.map((v:any)=>text(v,100)).filter(Boolean):[];demand(choices.length>=2&&choices.length<=6&&new Set(choices).size===choices.length,'Add 2–6 different poll choices.');poll=JSON.stringify({choices,ends:now+Math.max(1,Math.min(7,Number(b.days)||3))*86400000})}}
if(kind==='crosspost'){const source=await post(b.crosspost,user);demand(source.c.visibility==='public'||source.c.id===c.id,'Private community posts cannot be crossposted elsewhere.',403)}
if(p)demand(p.kind===kind,'Keep the original post type when editing.');
const flair=text(b.flair,40);demand(!flair||c.flairs.split(',').map((x:string)=>x.trim()).includes(flair),'Choose a community flair.');
if(p)await run('UPDATE posts SET title=?,body=?,url=?,flair=?,spoiler=?,edited=? WHERE id=?',title,text(b.body,12000),kind==='link'?text(b.url,2000):'',flair,b.spoiler?1:0,now,p.id);
else{const id=uid();await run('INSERT INTO posts(id,community,author,title,body,image,created,media,kind,url,flair,spoiler,poll,crosspost) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,c.id,user,title,text(b.body,12000),null,now,media?.id||null,kind,kind==='link'?text(b.url,2000):'',flair,b.spoiler?1:0,poll,kind==='crosspost'?b.crosspost:null);return {ok:true,id}}
if(superAdmin&&p.author!==user)await log(c.id,user,'Edited post · '+p.id);return {ok:true,id:p.id};
}
if(['comment','vote','save','hide','deletePost','pin','lock','pollVote','report'].includes(a)){
const {p,c}=await post(b.id,user,['comment','vote','pollVote'].includes(a));
if(a==='comment'){demand(!p.locked||c.owner===user||superAdmin,'Comments are locked.',403);const body=text(b.body,4000);demand(body,'Write a comment.');let parent=null;
if(b.parent){parent=await one('SELECT * FROM comments WHERE id=? AND post=?',b.parent,p.id);demand(parent,'Reply target not found.')}
await run('INSERT INTO comments(id,post,author,body,created,parent) VALUES(?,?,?,?,?,?)',uid(),p.id,user,body,now,parent?.id||null);
const recipient=parent?.author||p.author;if(recipient&&recipient!==user)await notify(recipient,'Someone replied to your conversation.',p.id,c.id);
}
if(a==='vote'){demand([-1,0,1].includes(b.value),'Invalid vote.');await run('INSERT INTO votes VALUES(?,?,?) ON CONFLICT(post,user) DO UPDATE SET value=excluded.value',p.id,user,b.value)}
if(a==='save'||a==='hide'){const table=a==='save'?'saved':'hidden';await run(b.value?'INSERT OR IGNORE INTO '+table+' VALUES(?,?)':'DELETE FROM '+table+' WHERE post=? AND user=?',p.id,user)}
if(a==='deletePost'){demand(p.author===user||c.owner===user||superAdmin,'Only the author or this community’s owner can remove this post.',403);await deletePost(p.id);if(c.owner===user||superAdmin)await log(c.id,user,'Removed post · '+p.title)}
if(a==='pin'||a==='lock'){demand(c.owner===user||superAdmin,'Only the community owner or super admin can do that.',403);await run('UPDATE posts SET '+(a==='pin'?'pinned':'locked')+'=? WHERE id=?',b.value?1:0,p.id);await log(c.id,user,a+' · '+p.title)}
if(a==='pollVote'){demand(p.poll,'This is not a poll.');const poll=JSON.parse(p.poll);demand(now<poll.ends,'This poll has closed.');demand(Number.isInteger(b.choice)&&b.choice>=0&&b.choice<poll.choices.length,'Invalid choice.');await run('INSERT INTO poll_votes VALUES(?,?,?) ON CONFLICT(post,user) DO UPDATE SET choice=excluded.choice',p.id,user,b.choice)}
if(a==='report')return await platformWrite({...b,action:'reportUser',post:p.id},user);
return {ok:true};
}
if(['editComment','deleteComment','commentVote'].includes(a)){
const comment=await one('SELECT * FROM comments WHERE id=?',b.id);demand(comment,'Comment not found.',404);const {p,c}=await post(comment.post,user,a!=='deleteComment');
if(a==='commentVote'){demand([-1,0,1].includes(b.value),'Invalid vote.');await run('INSERT INTO comment_votes VALUES(?,?,?) ON CONFLICT(comment,user) DO UPDATE SET value=excluded.value',comment.id,user,b.value)}
if(a==='editComment'){demand(comment.author===user||superAdmin,'Only the author or super admin can edit this comment.',403);demand(!p.locked||c.owner===user||superAdmin,'Comments are locked.',403);demand(text(b.body,4000),'Write a comment.');await run('UPDATE comments SET body=?,edited=? WHERE id=?',text(b.body,4000),now,comment.id)}
if(a==='deleteComment'){demand(comment.author===user||c.owner===user||superAdmin,'Only the author or community owner can remove this comment.',403);await run("UPDATE comments SET body='[deleted]',author='',edited=? WHERE id=?",now,comment.id);await run('DELETE FROM comment_votes WHERE comment=?',comment.id);await log(c.id,user,'Deleted comment · '+comment.id)}
if(a==='editComment'&&superAdmin&&comment.author!==user)await log(c.id,user,'Edited comment · '+comment.id);return {ok:true};
}
if(a==='message'){await canChat(user,b.recipient);const body=text(b.body,4000);const m=await checkMedia(b.media,user,'chat',b.recipient);if(m)demand(!await one('SELECT 1 FROM messages WHERE media=?',m.id),'Upload a new attachment for each message.');demand(body||m,'Write a message or attach an image.');demand(!b.audio&&!b.video,'Chats allow only text and images.');const id=uid();await run('INSERT INTO messages(id,sender,recipient,body,media,created) VALUES(?,?,?,?,?,?)',id,user,b.recipient,body,m?.id||null,now);return {ok:true,id}}
if(a==='readChat'){await run('UPDATE messages SET seen=1 WHERE sender=? AND recipient=?',b.id,user);return {ok:true}}
if(a==='deleteMessage'){const m=await one('SELECT * FROM messages WHERE id=?',b.id);demand(m&&m.sender===user,'Only the sender can delete this message.',403);await run('DELETE FROM messages WHERE id=?',m.id);await deleteMedia([m.media]);return {ok:true}}
if(a==='readNotifications'){await run('UPDATE notifications SET seen=1 WHERE user=?',user);return {ok:true}}
if(a==='block'||a==='follow'){demand(user!==b.id&&await one('SELECT 1 FROM profiles WHERE id=?',b.id),'Choose another person.');const table=a==='block'?'blocks':'follows';await run(b.value?'INSERT OR IGNORE INTO '+table+' VALUES(?,?)':'DELETE FROM '+table+' WHERE user=? AND target=?',user,b.id);return {ok:true}}
if(a==='deleteAccount'){
demand(b.confirm==='DELETE','Type DELETE to confirm.');demand(!await one("SELECT 1 FROM platform_roles WHERE user=? AND role='superadmin'",user),'The super-admin account cannot be deleted here.');demand(!await one('SELECT 1 FROM communities WHERE owner=?',user),'Transfer or delete your owned communities first.');
for(const p of await all('SELECT id FROM posts WHERE author=?',user))await deletePost(p.id);
const media=await all("SELECT id FROM media WHERE (owner=? OR recipient=?) AND scope NOT IN ('report','donation')",user,user);await deleteMedia(media.map(m=>m.id));
await DB().batch([stmt("UPDATE comments SET author='',body='[deleted]' WHERE author=?",user),...['votes','comment_votes','members','invitations','join_requests','saved','hidden','poll_votes','notifications'].map(t=>stmt('DELETE FROM '+t+' WHERE user=?',user)),stmt('DELETE FROM messages WHERE sender=? OR recipient=?',user,user),stmt('DELETE FROM blocks WHERE user=? OR target=?',user,user),stmt('DELETE FROM follows WHERE user=? OR target=?',user,user),stmt('DELETE FROM reports WHERE reporter=?',user),stmt('DELETE FROM profiles WHERE id=?',user)]);
return {ok:true};
}
demand(false,'Unknown action.');
}

