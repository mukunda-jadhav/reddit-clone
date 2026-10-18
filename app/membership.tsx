'use client';
import {useState} from 'react';
export default function MembershipControl({community:c,joined,action,request}:{community:any,joined:boolean,action:(b:any)=>Promise<any>,request:()=>void}){
 const [busy,setBusy]=useState(false);
 async function act(b:any){setBusy(true);try{return await action(b)}finally{setBusy(false)}}
 if(c.banned)return <span className="badge">Participation restricted</span>;
 if(joined)return <button disabled={busy} className="secondary" onClick={()=>act({action:'join',id:c.id,join:false})}>Joined · leave</button>;
 if(c.invited)return <button disabled={busy} className="primary" onClick={()=>act({action:'join',id:c.id,join:true})}>Accept invitation</button>;
 if(c.visibility==='public')return <button disabled={busy} className="primary" onClick={()=>act({action:'join',id:c.id,join:true})}>Join</button>;
 if(c.requestStatus==='pending')return <div className="row wrap"><span className="badge">Request pending</span><button disabled={busy} onClick={()=>act({action:'cancelJoinRequest',id:c.id})}>Cancel request</button></div>;
 if(c.requestStatus==='rejected'||c.requestStatus==='approved')return <button disabled={busy} onClick={async()=>{if(await act({action:'cancelJoinRequest',id:c.id}))request()}}>Request again</button>;
 return <button className="primary" onClick={request}>Request to join</button>;
}
