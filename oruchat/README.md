# OruChat Web — dark responsive messaging MVP

OruChat is a responsive React + Vite web application backed by Supabase. It is designed to work in desktop browsers and mobile browsers and includes a basic installable PWA shell. This project is a fresh web client; it does not overwrite the existing Flutter/Android OruChat project.

## Included in this OruChat 1.1 upgrade

- Email/password registration and login (no OTP flow in the app)
- Profile editor with profile-picture upload to Supabase Storage, display name, username and mood
- Friends, friend requests, direct chats and basic group creation
- Realtime text messages, file/image/video/audio attachments and voice-message recording
- One-to-one WebRTC audio/video call prototype (STUN only; network compatibility varies)
- Starred messages, per-message expiry choices (1 minute, 1 hour, 24 hours, 1 month), and a quick 1-minute expiry toggle
- Clear-my-messages action and block-contact action
- Privacy preference controls for profile photo, online status, last seen, stories and location sharing
- Last-seen / online labels and profile avatars are hidden in the app UI according to the selected visibility preference
- Location sharing by sending a Google Maps link after browser permission is granted
- Story composer: image, video (up to 30 seconds), or text-only stories; 24-hour expiry; 24 filters; 20 font choices; text colour, size, animation and movable text placement; rotate and zoom/crop controls
- Image-send editor with 24 filters, rotate and zoom/crop controls
- OruChat logo asset, Terms & Conditions, Privacy Notice, Oru Design developer link, and Support screen with the supplied UPI QR and UPI ID
- Responsive dark-first desktop/mobile interface and installable PWA shell

## Important limitations

This remains an MVP, not a production WhatsApp replacement. The privacy settings currently control what this client displays and some local actions; they are **not yet a complete server-side field-level privacy boundary**. Do not use them to protect highly sensitive information. The one-minute quick-expiry option is timed deletion, not true view-once-after-opening. Expired messages are hidden from API reads by the upgrade SQL, but physical database/storage cleanup requires a scheduled retention job. Story image filters/rotation/zoom are baked into uploaded image files; video filter effects are preview-only. The text animation metadata is stored, but the text overlay is not composited into the uploaded video.

Channels, full group-member management, group calls, real sticker/GIF packs, polls, restricted/locked chats, and full end-to-end encryption are not complete in this build. Calls use a public STUN server only and may fail behind restrictive NAT/firewalls without a TURN relay. Browser notification permission is not equivalent to reliable background push delivery. Messages are stored server-side in readable form; HTTPS protects transport but does not provide end-to-end encryption. The supplied Terms and Privacy documents are starter templates and require legal review and adaptation before public launch.

## 1. Create a free Supabase project

1. Open https://supabase.com/dashboard and create a project.
2. Choose a strong database password and keep it private. It is not needed in the frontend.
3. Open **Project Settings → API** (or API Keys) and copy the Project URL and publishable/anon key.
4. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and run it.
5. Open another **New query**, paste all of `supabase/upgrade_v2.sql`, and run it. This adds the profile visibility fields and story media settings used by this upgrade.
6. In **Storage**, verify the `chat-media`, `profile-media`, and `story-media` buckets exist. The SQL creates these buckets and their starter policies.
7. In **Authentication → Providers → Email**, enable Email and turn **Confirm email** OFF if you want email/password accounts without OTP or confirmation links. This means the app does not verify that a registrant owns the email address. Use strong passwords and consider enabling confirmation before public launch.
8. In **Authentication → URL Configuration**, set the Site URL to your local development URL while testing, then change it to your deployed HTTPS URL.
9. In **Database → Replication** (or Publications), confirm `public.messages` is included in `supabase_realtime`. The SQL attempts to add it automatically.

## 2. Configure and run

Requires Node.js 20+ and npm.

```bash
# In the project folder
npm install
cp .env.example .env
```

Edit `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Then run:

```bash
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

**Windows PowerShell:** use `Copy-Item .env.example .env` instead of `cp` if preferred.

## 3. Test two accounts

1. Register Account A and Account B using different email addresses.
2. In Account A, choose **Find people**, search Account B's exact username, and send a friend request.
3. Sign in as Account B and accept the request in Friends.
4. Sign in as Account A, open Find people, search Account B and choose Message. The direct chat will now be created.
5. Send messages and attachments. Open a second browser profile/incognito window to test realtime updates.
6. For calls, allow microphone/camera permissions and test with two different devices/browsers. Both users need to be online and the network must permit direct WebRTC connectivity.

## 4. Deploy free

A straightforward free static hosting option is Cloudflare Pages or GitHub Pages. Push this folder to a GitHub repository, connect it to Cloudflare Pages, set build command `npm run build` and output directory `dist`, and add the two `VITE_SUPABASE_*` environment variables in the hosting dashboard. Set the deployed HTTPS URL in Supabase Auth URL Configuration. Never add a Supabase `service_role` or secret key to this frontend.

## Security notes

- Only the Supabase publishable/anon key belongs in `.env` for this browser app. It is public by design; Row Level Security is the actual data boundary.
- Do not expose the database password or service-role key.
- Review and penetration-test all RLS policies before inviting real users. The SQL is a practical MVP baseline, not a security audit.
- Username login resolves usernames to email via a security-definer RPC. Public username enumeration is possible in this MVP; consider changing to verified usernames / edge-function rate limiting before public launch.
- The initial profile directory is discoverable by signed-in users. Add privacy controls before production.
- File size is capped at 25 MB per upload. Storage and database usage are subject to Supabase free-plan quotas.

## Project structure

```text
oruchat-web/
├── public/manifest.webmanifest
├── src/
│   ├── lib/supabase.js
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
├── supabase/schema.sql
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```
