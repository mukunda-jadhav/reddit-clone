import {env} from 'cloudflare:workers';
// Only this allowlisted public web configuration is returned to the browser.
const value=(key:string)=>String((env as unknown as Record<string,unknown>)[key]||process.env[key]||'').trim();
export function firebaseConfig(){return {apiKey:value('FIREBASE_API_KEY'),authDomain:value('FIREBASE_AUTH_DOMAIN'),projectId:value('FIREBASE_PROJECT_ID'),appId:value('FIREBASE_APP_ID')}}
export const SUPER_ADMIN_EMAIL='mukundjadhav1907@gmail.com';
