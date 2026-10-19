import {one} from '../../lib/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {await one('SELECT 1 FROM profiles LIMIT 1'); return Response.json({status:'ok'});}
  catch {return Response.json({status:'unavailable'}, {status:503});}
}
