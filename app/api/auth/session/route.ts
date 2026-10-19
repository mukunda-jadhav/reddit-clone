import {verifyFirebaseToken} from '../../../lib/token';
import {firebaseConfig} from '../../../lib/firebase-config';
import {SESSION_COOKIE} from '../../../lib/auth';
import {origin,demand,fail} from '../../../lib/server';
function cookie(req:Request,value:string,age:number){return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.NODE_ENV==='production'||new URL(req.url).protocol==='https:'?'; Secure':''}`}
export async function POST(req:Request){try{
 origin(req);demand(Number(req.headers.get('content-length'))<16000,'Request too large.',413);
 const b:any=await req.json();demand(typeof b.token==='string'&&b.token.length<15000,'Invalid sign-in token.',401);
 let user;try{user=await verifyFirebaseToken(b.token,firebaseConfig().projectId)}catch{demand(false,'Google sign-in could not be verified. Please sign in again.',401)}
 return Response.json({ok:true},{headers:{'Set-Cookie':cookie(req,b.token,Math.max(0,user!.expires-Math.floor(Date.now()/1000))),'Cache-Control':'no-store'}});
 }catch(e){return fail(e)}}
export async function DELETE(req:Request){try{origin(req);return Response.json({ok:true},{headers:{'Set-Cookie':cookie(req,'',0),'Cache-Control':'no-store'}})}catch(e){return fail(e)}}
