# Freespace — community/social feature audit

Updated 19 October 2026. Scope: community and social functionality; paid subscriptions and ads excluded. An optional donation QR is now requested.

## Changes in this update

| Previously missing or incomplete | Current implementation |
| --- | --- |
| Focused navigation | Violet/coral design, compact welcome panel, quick composer, clearer navigation, responsive community cards |
| Community privacy | Public, private (invitation or approved request), and restricted (approved posters) communities |
| Community ownership | Creator becomes owner; server verifies ownership or super-admin permission for every administrative action |
| Owner management | Edit description, privacy, rules, wiki, flairs, icon/banner; invite/revoke invitations; remove/ban/unban members; transfer ownership; delete community |
| Owner moderation | Remove posts/comments, pin posts, lock comments, review/dismiss reports, view action history |
| Community media | Image uploads (PNG/JPEG/GIF/WebP, 5 MB); video uploads (MP4/WebM, 25 MB); video byte-range playback |
| Private media protection | Media requests check community membership or super-admin review permission; removed members lose access; unfinished uploads are owner-only |
| Personal chats | One-to-one text and image messages, conversation list, read state, older-message loading, sender deletion, blocking, profile setting to disable incoming chats |
| Chat media restrictions | Server rejects video and audio uploads; no audio-note recording UI |
| Additional post types | Link posts, polls (2–6 choices, 1–7 days), crossposts; private posts cannot be crossposted outside their community |
| Conversation tools | Nested replies, comment votes, edit/delete own posts and comments, spoiler reveal, post flairs |
| Discovery | Search, flair filters, latest/trending/top sorting, feed pagination, followed users/communities |
| Personal tools | Saved posts, hidden posts, public profile pages, avatars, follows, blocks, public-post karma |
| Notifications | Replies, reports, invitations, unread indicators, mark-as-read |
| Account deletion | Removes ordinary profile/content/media/chat data; retains moderation evidence and bans. Owned communities must first be transferred or deleted; super admin cannot self-delete. |

## New Freespace administration

- Firebase Google sign-in with server-side RS256 signature, issuer, audience, expiration, verified-email and provider checks. Configure later through .env locally or Render environment variables; no password is stored.
- Super-admin role bootstraps only from the specified verified Google email. Ordinary users cannot assign roles. Existing ChatGPT identities are not automatically linked.
- Super admin reviews public/private communities without joining or appearing in member lists. Private reads are logged. This does not expose private chats. Super admin can also manage community settings, membership, content and deletion.
- Website bans are checked on every authenticated API/media/upload request. They restrict an account, not anonymous public browsing or alternate accounts.
- Report-user forms require a reason and screenshot. Evidence is available only to the reporter, relevant community owner, and super admin. No automatic bans from reports.
- Community bans require a reason. Owners can review evidence, dismiss/resolve reports, ban/unban people, and see their own action history.
- Donation footer with QR upload, editable message, and show/hide control for super admin or appointed platform moderators. QR hidden until configured.
- 157 PostgreSQL API/permission/cryptographic checks plus Cloudinary adapter tests cover new permissions and failure paths. Real Google OAuth sign-in remains untested until Firebase is configured.

## Important differences from Reddit

This is a functioning community application, not complete Reddit feature parity. These features remain unimplemented:

- Multi-image galleries and rich-text/Markdown editing.
- Cross-device drafts, scheduled/recurring posts, and post history/version restoration.
- Group chats, chat requests/acceptance queues, typing indicators, and instant WebSocket delivery. Current one-to-one chats refresh about every eight seconds while open.
- Browser/mobile push notifications and email notifications.
- Custom feeds, advanced recommendation/personalization systems, user-flair systems, AMAs, live events, and platform-scale analytics.
- Wiki revision history, modmail, moderation appeals, community moderator teams. Community owners retain settings/delete control; appointed platform moderators can manage donations.
- Video transcoding, generated thumbnails, adaptive streaming, and large-file resumable uploads. Video codec support depends on the browser.
- Standalone email/password registration, recovery, and two-factor authentication. Google sign-in through Firebase is implemented but awaits runtime environment configuration; Google manages credential recovery and account security.
- Native mobile apps and platform-scale load/abuse testing.

Ads, subscriptions, and automatic content filtering are excluded. Optional donations use a user-supplied payment QR; no payment processing is implemented. Community owners can manually moderate their own community; they cannot administer another community or read other people's private chats through owner tools.

## Hosting and privacy

The Render deployment is publicly reachable. Private community, chat, and report media are access-controlled by the backend and stored as authenticated Cloudinary assets. Personal chats are not end-to-end encrypted.

The database is Neon PostgreSQL; startup migrations use migrations/0001_postgres.sql. Old SQLite/D1 records and R2 uploads are not automatically copied. The previous Sites deployment remains separate.

## Render migration verification

- Standard Next.js production build and TypeScript checks.
- 157 checks execute production API handlers and query adapter against PostgreSQL through PGlite.
- Real transaction rollback, case-insensitive search, sorting, permissions and Firebase token signatures are checked.
- Cloudinary adapter tests verify authenticated uploads, short-lived signed downloads, range forwarding and failure handling using a mocked provider transport.
- Live Google login, Neon network connectivity and Cloudinary uploads require user-supplied configuration and have not been tested against their accounts.

## Bugs fixed in this pass

- Prevented switching destinations during post uploads and abort uploads on component/target changes; blocked submission while uploads are active.
- Preserved community bans when a profile is deleted/recreated.
- Allowed authorized owner/super-admin settings edits to retain existing branding uploads owned by another administrator.
- Protected community owners and super admins from accidental community removal/bans.
- Kept join requests separate from membership; approval checks account bans and cleans invitations.
- Exposed only allowlisted Firebase public configuration through the runtime config endpoint.

## Verification

- TypeScript and production-build checks.
- Previous version: local multi-user API suite covering owner/member/outsider access, invitations, private posts/media, owner actions, voting, comments, polls, follows, saves/hides, video transport, chats, and deletion.
- Current Freespace desktop browser preview checked: homepage, community discovery, and signed-out private-community request flow. Firebase OAuth remains untested with live credentials because configuration is intentionally pending.
- Test accounts and test records are local-only; they are not seeded into the hosted database.

## Comparison references

- [Reddit community settings](https://support.reddithelp.com/hc/en-us/articles/15484546290068-Community-settings)
- [Reddit community types](https://support.reddithelp.com/hc/en-us/articles/360060416112-What-are-public-restricted-private-and-premium-only-communities)
- [Reddit moderation tools](https://support.reddithelp.com/hc/en-us/articles/15484384020756-Moderation-Tools-overview)
- [Reddit Chat](https://support.reddithelp.com/hc/en-us/articles/39411701270036-How-to-use-Reddit-Chat)
