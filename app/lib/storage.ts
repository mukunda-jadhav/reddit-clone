import {v2 as cloudinary} from 'cloudinary';

export class StorageFailure extends Error {
  constructor(message: string, readonly status = 502) { super(message); }
}
function uploadFailure(error: any) {
  const status = Number(error?.http_code) || 0;
  const message = String(error?.message || '');
  // Classify provider errors without exposing credentials, signatures or request URLs.
  const credentials = status === 401 || /invalid (api.?key|signature|cloud.?name)|unknown api.?key/i.test(message);
  const quota = status === 420 || status === 429 || /quota|credit|limit exceeded/i.test(message);
  const kind = credentials ? 'credentials' : quota ? 'quota' : status === 403 ? 'access' : 'upload';
  console.error('Cloudinary upload failed', {kind, status});
  return new StorageFailure(credentials
    ? 'Upload credentials are invalid. Check the three Cloudinary values in Render and redeploy.'
    : quota ? 'The upload service quota has been reached.'
    : status === 403 ? 'Cloudinary denied this upload. Check the account and media settings.'
    : 'Cloudinary could not upload this file. Try a different image; check Render logs if it continues.');
}

function client() {
  const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY?.trim();
  const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) throw new StorageFailure('Uploads are not configured. Set all three Cloudinary variables in Render and redeploy.',503);
  cloudinary.config({cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true});
  return cloudinary;
}
const publicId = (id: string) => 'freespace/' + id;
const formatFor = (mime: string) => ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'}[mime]);
export const storage = {
  async put(id: string, bytes: Uint8Array, options: {httpMetadata: {contentType: string}}) {
    const mime = options.httpMetadata.contentType;
    const resource_type = mime.startsWith('video/') ? 'video' : 'image';
    // Authenticated assets prevent direct public access to chats, evidence and private posts.
    await new Promise((resolve, reject) => {
      const stream = client().uploader.upload_stream({public_id: publicId(id), resource_type, type: 'authenticated', overwrite: false}, (error, result) => error ? reject(uploadFailure(error)) : resolve(result));
      stream.on('error', error => reject(uploadFailure(error)));
      stream.end(Buffer.from(bytes));
    });
  },
  async delete(id: string, mime?: string) {
    const kinds = mime ? [mime.startsWith('video/') ? 'video' : 'image'] : ['image','video'];
    for (const resource_type of kinds) await client().uploader.destroy(publicId(id), {resource_type, type:'authenticated', invalidate:true});
  },
  async get(id: string, mime: string, range?: string) {
    const format = formatFor(mime);
    if (!format) throw new Error('Unsupported stored format');
    const url = client().utils.private_download_url(publicId(id), format, {
      resource_type: mime.startsWith('video/') ? 'video' : 'image', type:'authenticated',
      expires_at: Math.floor(Date.now()/1000)+60, attachment:false
    });
    // Proxy after application authorization. Never expose a reusable provider URL.
    const response = await fetch(url, {headers: range ? {Range:range} : {}, cache:'no-store', signal:AbortSignal.timeout(30000)});
    if (!response.ok && response.status !== 416) throw new Error('Media provider request failed');
    return response;
  }
};
