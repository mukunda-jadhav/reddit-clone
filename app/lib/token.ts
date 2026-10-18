import {createRemoteJWKSet,jwtVerify} from 'jose';
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export async function verifyFirebaseToken(token:string,projectId:string,keySet:Parameters<typeof jwtVerify>[1]=keys){
 if(!projectId)throw Error('Google sign-in has not been configured.');
 const {payload:p}=await jwtVerify(token,keySet,{algorithms:['RS256'],issuer:'https://securetoken.google.com/'+projectId,audience:projectId,requiredClaims:['exp','iat','sub','auth_time']});
 const now=Math.floor(Date.now()/1000),provider=p.firebase as {sign_in_provider?:string}|undefined;
 if(!p.sub||p.sub.length>128||typeof p.iat!=='number'||p.iat>now||typeof p.auth_time!=='number'||p.auth_time>now||typeof p.email!=='string'||p.email_verified!==true||provider?.sign_in_provider!=='google.com')throw Error('A verified Google account is required.');
 return {id:'firebase:'+p.sub,email:p.email.toLowerCase(),expires:p.exp!};
}
