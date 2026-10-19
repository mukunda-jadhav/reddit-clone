import {firebaseConfig} from '../../../lib/firebase-config';
export const dynamic='force-dynamic';
export async function GET(){return Response.json(firebaseConfig(),{headers:{'Cache-Control':'no-store'}})}
