# Motion Forge v4 • HAXIONTECH

## Open your existing studio

1. Use the existing protected Netlify address. Keep team sign-in required for **all deploys**. Sign in as the existing Netlify owner. Never share that account. If a new team seat would cost money, stop.
2. Unlock the owner vault with the business login ID. Only a new vault asks you to create a password. Use a unique password of at least 15 characters. Save it in a password manager. Never reuse your email password. If you see an unexpected first-run prompt, check your browser origin and account before continuing.
3. Before editing older work, download your current project under Editor → Projects and important videos under Review → All saved videos. Downloads contain unencrypted media. Keep them private. The v3 vault record and IndexedDB stores are retained. New settings, jobs and version records are additive. There is no cross-device media sync, password recovery or automatic media deletion. Losing browser storage or the vault key can lose access. Use one editing tab.
4. Settings → Production schedule starts with six videos, a 20:30 planning time and 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 slots in Asia/Kolkata. Save changes explicitly. Slots must be unique and ordered, one per video. This is a plan. Creation and publication are manual. Resuming the queue only enables render actions.
5. Select a slot to create a storyboard. Edit its script, scenes and timeline. Open Media to add authorized screenshots, clips or photos. Keep fictional designs marked as concepts. In Audio, import a recording you can use commercially or review the local English voice and model terms before synthesis. Casting notes describe intended performance. They do not infer rights, age or emotion. Review the actual pronunciation, timing, claims, disclosure, music and rights before approval.
6. Preview and export in the editor or queue an immutable snapshot. Review → Review version plays the saved file. Save the final title, caption, tags, platform, date, time and disclosure. Each render has its own review status. Saving metadata clears that version’s local approval. Reject returns to editing. Old snapshots remain accessible. The desktop local file allows simulated approvals only. No action in this release publishes, even after approval. Team decisions apply only to their immutable shared records. Revoke previous team decisions before replacing a version.
7. Insights accepts manually verified native metrics and inquiry counts after 24 and 48 hours. Missing data remains blank. No performance outcome is guaranteed.

## Offline and PC workflow

Open dist/index.html in Chrome or Edge, or launch the following command and open http://127.0.0.1:8000/ on that computer. Local mode has its own credentials and browser storage. In the private ZIP, open .local/index.html for the personal sample or import drafts/Table-for-Two.motion.json in Projects. This restaurant design is fictional. Treat the narration, music and image as private review material.

    python -m http.server 8000 --bind 127.0.0.1 --directory dist

For PC rendering, install Node 22.12 or newer and FFmpeg with ffprobe, libx264 and AAC on PATH. Run from the extracted source directory.

    npm ci --prefix worker
    node worker/render.mjs --health
    node worker/render.mjs drafts/Table-for-Two.motion.json

Queue → Resume queue → Save PC job downloads the exact JSON. Run the following on that unmodified file. Keep the PC awake. Progress is written to renders under the input fingerprint. Re-run the same command to reuse completed scenes. If a crash leaves a running file, verify the old process stopped before removing only that lock. Keep outputs on a private disk with enough free capacity.

    node worker/render.mjs job.motion.json

Return movie.mp4 and receipt.json together with Import PC result. The browser checks the two hashes, dimensions and duration. Receipts detect mismatches, not authorship. Verify playback yourself. The worker uses 2D graphics, static images, a supplied voice and optional music. It requires narration and does not reproduce browser tap sounds. For clips and recorded websites use browser export. Convert a WebM with audio if browser MP4 is unavailable.

    node worker/render.mjs input.webm
    ffmpeg -n -i input.webm -vf "fps=30,format=yuv420p" -c:v libx264 -crf 18 -c:a aac -ar 48000 output.mp4

Use the second command if the WebM lacks duration metadata. For capture, install Chrome on the PC and use only a public page you control or have permission to record. Replace the example address. Omit the optional tap unless the selector names a safe control. No private sessions or credentials. A site can still produce side effects from an interaction. Inspect the resulting screenshot, viewport, frame journal and MP4 before import.

    node worker/capture.mjs https://your-site.example --authorized
    node worker/capture.mjs https://your-site.example --authorized --tap=#show-menu

For a real 3D device shot, use Blender with a 390 × 844 or proportionally scaled portrait screenshot. Supply a fresh output folder. Add --still to the first command for a single test frame. Without it the sequence has 120 frames.

    blender -b --factory-startup --python-exit-code 1 --python worker/device.py -- viewport.png device
    ffmpeg -n -framerate 30 -i device/phone-%04d.png -pix_fmt yuv420p -c:v libx264 phone.mp4

Import the result as a full-frame clip. The 3D brief alone never renders a 3D scene.

## Team sign-in • operator setup pending

1. Use a dedicated, authorized Supabase Free project. Do not enable billing. Back up existing database rows, schema and media separately before applying SQL. Review supabase/001_private.sql before running it once in SQL Editor. It creates new mf_ tables and restricts access to the reserved motion-forge-private bucket. Stop on any name conflict. The app does not need a public bucket or service-role key.
2. In Authentication settings disable new user signups, anonymous sign-ins and unwanted providers. Require confirmed email. Set the invitation email template to deliver the private token hash with {{ .TokenHash }} directly to each invitee. Instruct recipients to paste it only in Team space → Accept an invitation. Never forward tokens or include them in chat. Verify email delivery limits before inviting. Supabase default email delivery may be restricted. Do not pay for SMTP.
3. The operator invites the designated business owner first through Authentication → Users. Check the email and new UUID in the dashboard. Assign the exact invited UUID one role in SQL Editor. Replace the UUID placeholder and use owner exactly once. Only the designated business account gets owner. Repeat for each invited admin, creator or viewer. Do not grant database editor access to team members.

       insert into public.mf_members (user_id,role)
       values ('REPLACE_WITH_INVITED_UUID'::uuid,'owner');

4. On the existing Netlify project, set MOTION_SUPABASE_URL to the HTTPS project root without a trailing slash and MOTION_SUPABASE_PUBLISHABLE to the sb_publishable_ key. Use production Functions scope. Never enter a service-role key. Redeploy the same reviewed bundle privately to activate configuration. Do not disable Netlify protection. If limited access or a paid seat blocks a teammate, leave access blocked.
5. Each invited user sets their own team password in Team space. The signed-in session is short-lived. Sign out of Team space separately and sign out of Netlify on shared devices. To remove access, revoke the membership in SQL Editor and invalidate the Supabase session. Test owner, admin, creator, viewer and a nonmember with disposable records before using real data. Viewer reads metadata. Creator and admin can submit jobs and versions. Only the owner can decide. Team sharing sends script, metadata and hashes after confirmation. Media stays local. The Team portal is separate from the owner editor. A matching local owner-approved file is required in the UI for team approval.
6. Monitor Supabase database and egress on its Usage page and hosting credits in Netlify. No cloud media uploads or automatic background jobs are enabled. Browser estimates protect new render and queue saves when available. Remaining cloud quota is not measured in the app. Stop manual transfers if allowance is uncertain.

## Optional server connections

Use production function environment variables only. Never put keys in Git, the browser console, downloads or support messages. Keep the existing owner allowlist. Generate a cryptographically random 32-byte secret locally using a password manager and set MOTION_SEAL to its 64 hexadecimal characters. Back it up securely. Losing or replacing it makes saved provider credentials unreadable. Set MOTION_ORIGIN to the exact existing HTTPS origin without trailing slash. Do not enable any integration requiring payment.

- For Gemini use a separate project with billing disabled. Confirm current terms, free model access and remaining usage in AI Studio. Only then set MOTION_GEMINI_UNBILLED to confirmed. Settings → Connected services → Gemini → Manage accepts the API key. Test model access before selecting the writer. The model is pinned to gemini-3.1-flash-lite. An access test cannot verify billing. Google may use unpaid input/output for product improvement. Use generic briefs only. No client materials. Switch explicitly to Local stories if blocked.
- Fish s3-pro-free is for personal tests only. No publishing rights are assumed. Use an authorized ID. Settings saves encrypted keys on the server only after consent. The editor's one-time test does not persist keys. Remove stored copies and revoke or rotate at the provider. No paid fallback.
- Register your own Google web OAuth client and Instagram professional app. The callback for both is your exact MOTION_ORIGIN followed by /.netlify/functions/connections. Add MOTION_GOOGLE_ID, MOTION_GOOGLE_SECRET, MOTION_INSTAGRAM_ID and MOTION_INSTAGRAM_SECRET only for the services you need. Enable only necessary APIs. Redeploy privately after configuration.
- Settings → Publishing and Drive → Manage → Connect or replace requests explicit provider consent. Test access and confirm the exact account. Google requests drive.file separately from youtube.upload and youtube.readonly. Instagram requests instagram_business_basic and instagram_business_content_publish. Reconnect when the short-lived Instagram grant expires. Disconnect removes the stored token. Revoke the authorization separately in the provider's account controls.
- OAuth and the Supabase invitation flow require live testing. No automatic Drive transfer, native analytics ingestion or publication is enabled. The separate worker/publish.mjs library requires a trusted approval source, atomic claims, approved temporary media delivery, verified scopes, platform disclosures, usage budget and an explicitly enabled campaign. Its tests use only simulated requests. No production scheduler or public media endpoint is installed. Never retry an ambiguous upload until the native account has been reconciled.

## Build, deploy and roll back

From clean public source run python configure.py with the original Netlify owner email and the business login email to generate the ignored server allowlist. No passwords. The personal archive retains the original configured digests. Never change the existing IDs. Run npm ci and python build.py. Deploy only dist/index.html, netlify.toml, the root package files and netlify/ to the existing protected project using a private Netlify build. Keep dist as the publish path. Never upload the ZIP or media folders. Never use a new origin for the existing vault.

Keep the prior protected deploy and source backup. Check unauthenticated access is blocked on the site and functions after deployment. If login or existing exports fail, stop editing and restore the previous deploy in Netlify Deploys. Do not clear browser data or drop database objects. Restore cloud data from verified backups only after review.

Run node tests/planner.cjs, node tests/agent.cjs, node tests/policy.cjs, node tests/vault.mjs, node tests/team.mjs, node tests/oauth.mjs, node tests/dispatch.mjs, node tests/fish.mjs and node worker/roles.test.mjs after installing both sets of dependencies. See TESTS.md for scope.

## Provider references

- https://supabase.com/docs/guides/auth/general-configuration
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/terms
- https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/youtube/v3/docs/videos/insert
- https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/content-publishing/
