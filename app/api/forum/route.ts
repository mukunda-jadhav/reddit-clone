import {identity,origin,json,fail,demand} from '../../lib/server';
import {readForum} from '../../lib/read';
import {writeForum} from '../../lib/write';
export async function GET(req:Request){try{return json(await readForum(req,await identity()))}catch(e){return fail(e)}}
export async function POST(req:Request){try{origin(req);const user=await identity(true);demand(Number(req.headers.get('content-length')||0)<100000,'Request too large.',413);return json(await writeForum(await req.json(),user))}catch(e){return fail(e)}}
