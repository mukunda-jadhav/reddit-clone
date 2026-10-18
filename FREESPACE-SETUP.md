# Freespace setup

The updated application is available locally at http://127.0.0.1:5173. Publication status is reported in the task response.

## Connect Firebase

1. In your Firebase project, register a Web app and copy its public `firebaseConfig` (apiKey, authDomain, projectId, appId). Fill the matching FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID and FIREBASE_APP_ID keys in your ignored `.env` file (see `.env.example`). For hosting, set those same keys in Sites runtime environment variables; local .env files are never published.
2. Enable Google in Authentication > Sign-in method. Set the support email as required by Firebase.
3. Add your preview and deployed domains under Authentication > Settings > Authorized domains. Use localhost for local testing; add the exact domain used in the browser. The existing deployed domain is common-ground-open-forum.sunset-chair-6319.chatgpt.site.
4. Restart the local preview after changing .env; for hosting, deploy after configuring runtime variables. No source edit is required. Sign in with the designated verified Google account to receive the super-admin role, then create a Freespace profile.

Do not put a password or service-account private key into the client configuration. Google sign-in does not need the password supplied in conversation. The app verifies ID tokens using Google's public signing keys. It does not use the ChatGPT identity headers for application authorization.

Existing ChatGPT profiles/content remain stored; Google UIDs are distinct and are not automatically merged. Linking or transferring an existing identity requires an explicitly verified mapping. The existing Sites outer hosting gate remains owner-private until separately changed.

## Donation QR

Platform tools > Donations: upload the real payment-provider QR image, add a message, select Show donation QR, and save. No placeholder payment destination is configured. A platform moderator can manage this panel; only the super admin can appoint moderators. Verify the QR destination yourself before publishing it.

## Moderation

Report user from a profile or a post menu, with reason and screenshot. Community owners review community reports in Community tools > Reports and can ban users with a reason. Super admin reviews all reports in Platform tools and can issue/revoke website account bans. Private-community names and descriptions are discoverable so users can request access. Requests can be approved or declined in Community tools > Requests; invitations remain supported. The super admin can manage every community, including settings, posts/comments, membership and deletion. Super-admin review does not add a membership and is audited. Personal chats are not exposed to the super admin.

## Verification

- Production build and TypeScript checks.
- `node scripts/test-platform.mjs`: 151 isolated checks, using actual migrations and handlers with test-only identity/storage adapters, plus real JWT cryptographic verification tests.
- Preview HTTP and public-feed API checks.
- Real Google OAuth remains unverified until the Firebase environment variables are supplied. Visual review is documented in the task response.
- Earlier `test-social.mjs` and `test-forum.mjs` target the prior ChatGPT identity implementation; they must not be used as proof of current authentication behavior.
