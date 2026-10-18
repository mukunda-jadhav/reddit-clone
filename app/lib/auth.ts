import {cookies} from 'next/headers';
import {firebaseConfig} from './firebase-config';
import {verifyFirebaseToken} from './token';
export const SESSION_COOKIE='freespace_session';
export async function authenticatedUser(){
 const token=(await cookies()).get(SESSION_COOKIE)?.value;
 if(!token)return null;
 try{return await verifyFirebaseToken(token,firebaseConfig().projectId)}catch{return null}
}
