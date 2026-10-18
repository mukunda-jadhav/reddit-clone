import {firebaseConfig} from '../../../lib/firebase-config';
export async function GET(){return Response.json(firebaseConfig(),{headers:{'Cache-Control':'no-store'}})}
