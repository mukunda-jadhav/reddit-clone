import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const tmp=await mkdtemp(path.join(tmpdir(),'freespace-storage-'));
const calls=[];
globalThis.__cloudinary={config(options){calls.push(['config',options])},uploader:{upload_stream(options,callback){calls.push(['upload',options]);return {on(){return this},end(bytes){calls.push(['bytes',bytes]);callback(null,{public_id:options.public_id})}}},async destroy(id,options){calls.push(['delete',id,options]);return {result:'ok'}}},utils:{private_download_url(id,format,options){calls.push(['url',id,format,options]);return 'https://api.cloudinary.com/test-signed-download'}}};
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{calls.push(['fetch',url,options]);return new Response(new Uint8Array([1,2]),{status:206,headers:{'content-range':'bytes 0-1/3'}})};
Object.assign(process.env,{CLOUDINARY_CLOUD_NAME:'test',CLOUDINARY_API_KEY:'test',CLOUDINARY_API_SECRET:'test'});
try {
  await build({entryPoints:['app/lib/storage.ts'],bundle:true,platform:'node',format:'esm',outfile:path.join(tmp,'storage.mjs'),plugins:[{name:'sdk',setup(b){b.onResolve({filter:/^cloudinary$/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const v2=globalThis.__cloudinary'}))}}]});
  const {storage}=await import(pathToFileURL(path.join(tmp,'storage.mjs')));
  for(const mime of ['image/png','video/mp4']) {
    await storage.put('test',new Uint8Array([1,2,3]),{httpMetadata:{contentType:mime}});
    const upload=calls.filter(c=>c[0]==='upload').at(-1)[1];
    assert.equal(upload.type,'authenticated');assert.equal(upload.overwrite,false);
    assert.equal(upload.resource_type,mime.startsWith('video/')?'video':'image');
    const response=await storage.get('test',mime,'bytes=0-1');assert.equal(response.status,206);
    const url=calls.filter(c=>c[0]==='url').at(-1);assert.equal(url[3].type,'authenticated');
    assert(url[3].expires_at<=Math.floor(Date.now()/1000)+60);
    const request=calls.filter(c=>c[0]==='fetch').at(-1);assert.equal(request[2].headers.Range,'bytes=0-1');assert.equal(request[2].cache,'no-store');
    await storage.delete('test',mime);assert.equal(calls.filter(c=>c[0]==='delete').at(-1)[2].type,'authenticated');
  }
  globalThis.fetch=async()=>new Response(null,{status:500});await assert.rejects(()=>storage.get('test','image/png'));
  const realConsole=console.error;console.error=()=>{};
  try {
    globalThis.__cloudinary.uploader.upload_stream=(options,callback)=>({on(){return this},end(){callback({http_code:401,message:'Invalid API key secret-value'})}});
    await assert.rejects(()=>storage.put('test',new Uint8Array([1]),{httpMetadata:{contentType:'image/png'}}),error=>error.message.includes('credentials are invalid')&&!error.message.includes('secret-value'));
  } finally {console.error=realConsole}
  delete process.env.CLOUDINARY_API_SECRET;await assert.rejects(()=>storage.put('test',new Uint8Array(),{httpMetadata:{contentType:'image/png'}}));
  console.log('PASS Cloudinary adapter: authenticated uploads, private expiring downloads, ranges, deletion, failure handling');
} finally {globalThis.fetch=realFetch;await rm(tmp,{recursive:true,force:true})}
