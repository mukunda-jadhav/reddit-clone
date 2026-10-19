# Render deployment

This branch now runs Next.js on Node with Neon, Firebase Auth, and Cloudinary. The previous Sites deployment remains separate and unchanged.

## Neon

Create a new empty database. Copy its pooled PostgreSQL connection string into Render `DATABASE_URL`, retaining Neon's SSL parameters. Startup applies `migrations/0001_postgres.sql` once with a transaction, migration lock and ledger. Never expose this URL in client code.

Old D1/local SQLite records and R2 objects are NOT copied. Preserve the previous deployment until any desired data transfer is separately verified. Do not apply the old SQLite migrations to Neon.

## Cloudinary

Create an Image and Video API product environment. Add server-side environment variables:

- CLOUDINARY_CLOUD_NAME
- CLOUDINARY_API_KEY
- CLOUDINARY_API_SECRET

No unsigned preset is needed. Uploads use delivery type `authenticated`. The app checks community/chat/report permissions before proxying a short-lived signed download through `/api/image/:id`. Provider secrets and download URLs are never exposed to browsers. Images: 5 MB; community videos: 25 MB. Chats: text and images only. Provider quotas still apply.

## Firebase

Register a Web app and enable Google under Authentication > Sign-in method. Set:

- FIREBASE_API_KEY
- FIREBASE_AUTH_DOMAIN
- FIREBASE_PROJECT_ID
- FIREBASE_APP_ID

These four public configuration values are returned to the client. Do not add passwords or service-account keys. Add your Render hostname under Firebase Authentication > Settings > Authorized domains (and localhost/127.0.0.1 for local testing).

The verified Google account mukundjadhav1907@gmail.com receives super-admin access. Create its Freespace profile after signing in. Old ChatGPT identities are not automatically linked.

## Render

Connect mukunda-jadhav/reddit-clone, main branch, using **New > Blueprint**. `render.yaml` requests the eight provider values above. Alternatively create a **Node Web Service**, not a Static Site:

| Setting | Value |
| --- | --- |
| Node | 22.16.0 or later supported Node 22 release |
| Build | npm ci && npm run build |
| Start | npm run db:migrate && npm start |
| Health check | /api/health |

The server binds 0.0.0.0 and Render's PORT. Migrations run on startup; failures prevent startup. The health endpoint checks database/schema access without returning credentials.

For a custom domain set APP_ORIGIN=https://your-domain.example and add it to Firebase authorized domains. Otherwise Render's RENDER_EXTERNAL_URL controls origin checks automatically.

Render web services are publicly reachable; private communities and chats still enforce app permissions. The old Sites owner-only hosting gate does not carry over. Free services can sleep when idle; files are stored on Cloudinary rather than Render's temporary filesystem. Provider signup/verification rules remain outside this application.

## Verify after deploying

1. Open the homepage, sign in with Google, and create a profile.
2. Create public/private communities. Test invitations and request approvals with a second account.
3. Upload an image and short video. Confirm an outsider cannot fetch private media URLs.
4. Send a chat image; confirm a third account cannot fetch it.
5. Sign in as super admin and check Platform tools.

Live provider connections are unverified until your environment values are supplied. Tests use real PostgreSQL semantics through PGlite and mocked external identity/storage networking.

## Donations and moderation

Platform tools > Donations: upload a real payment QR, add a message, enable Show donation QR, and save. Payment collection/confirmation remains with your payment provider.

Owners manage their community and approve join requests. Invitations remain supported. Super admin manages all communities and site bans; private reviews are audited without joining. Personal chats remain participant-only. User reports require a reason and screenshot.

## References

- https://render.com/docs/deploy-nextjs-app
- https://render.com/docs/free
- https://neon.com/docs/connect/connect-from-any-app
- https://cloudinary.com/documentation/control_access_to_media
