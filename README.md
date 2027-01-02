# Motion Forge | HAXIONTECH
## Production studio v4

Read [SETUP.md](SETUP.md) first. Start at Home after unlocking. Open Editor to use the original timeline. This release adds a local queue, review, manually recorded insights and optional server connections. Team setup is separate. Publishing stays off.

## Private vault

1. On the private Netlify site, sign in with the existing Netlify owner account. This email can differ from the Motion Forge login ID.
2. Enter the HAXIONTECH Gmail address as the Motion Forge ID. On the first visit, set and confirm a new, unique password of at least 15 characters. Keep it in a password manager. There is no default, email reset or password recovery. Never enter your Gmail password here.
3. Later, use the same Motion Forge ID and password. The lock icon saves and reloads the current tab. Close other unlocked tabs and sign out of Netlify on shared computers. The app lock and Netlify session are separate.
4. Each successful export attempts to save a new encrypted copy on the device. Wait for the saved message. Choose Videos (film icon) to reopen, download or delete a copy. If storage is full or unavailable, download immediately. Projects → Save project file saves an editable copy separately.

Video and project data stay in browser storage. They are not synchronized across devices. Download backups before clearing site data, changing browsers or closing a private window. Downloads and the sample media inside this ZIP are ordinary unencrypted files. Existing v2 projects in this browser are migrated on the first successful save. Old standalone copies, downloads and other devices are unaffected.

Netlify authenticates the owner. The hosted function verifies the owner email and configured login ID and stores one encrypted key record using Netlify Blobs. Your password is used by Web Crypto locally. Losing the password or the server record can make previous files inaccessible. The hosted service requires the existing private Netlify site. Local mode has a separate account per origin and browser. It uses a local key record and can work without Netlify. Never assume that saving the same email and password in two different local profiles will transfer files.

## Open the editor locally

Extract the ZIP. On Windows, open **dist/index.html** in current Chrome or Edge. **launch.cmd** opens it in your default browser. The personal download also includes .local/index.html with a pre-mixed example setup. The smaller edition contains only code and original drawings. Open the actual file in a browser with JavaScript enabled. Document viewers may suppress scripts, storage or downloads. Set up a separate local ID and password when prompted. No paid account or API key is required.

For a more consistent local origin, run this in the extracted directory if Python is installed, then open http://127.0.0.1:8000/ on that computer.

    py -m http.server 8000 --bind 127.0.0.1 --directory dist

Editing, project files, audio mixing and video rendering work locally. Local speech synthesis needs its model files downloaded first. Fish Audio is an optional network test. Use Insights for verified manual entries. No automatic publishing is active.

## First 30-second video

1. Press Play. The fictional Forno example uses a hand-coded pizza illustration and interface. For the complete example use Projects → Open project file and select Table-for-Two.motion.json from the personal package. This brings in the illustrative AI image, instrumental bed and synthetic male narration. Never present this as a client result.

2. Select a scene in Storyboard or tap its timeline clip. Edit the headline, caption, transition or length. Tap the time ruler to seek. Drag storyboard rows on desktop or use Move earlier and Move later. On small screens scroll below the timeline for controls. Edit website details changes the name, selection, time and button across mock screens.
3. Choose Media and import a JPEG, PNG, WebP or a short browser-decodable recording. Full frame fits the whole clip. Clear the headline for an unobstructed centre. Phone frame vertically scrolls a tall screenshot. Clips play muted and hold on their last frame. The generated interface styles use the asset as part of a concept design.
4. For actual screen capture, use a secure origin or localhost in a supporting browser. Open your authorized website separately. Choose Media and Take screenshot or Record tab. Share only that tab and perform the actions yourself. Stop sharing to add the clip. If unavailable, use the phone's recorder or upload a screenshot. Never capture private notifications or sensitive customer information.
5. Audio → View narration script gives timing prompts. Import an authorized, natural male English recording or record with the microphone. Loading a voice lowers music volume. Both start at zero. Adjust levels and scene lengths manually to fit. Check for low volume and clipped endings. Music does not loop. The sample track decays near the final card. Longer stories need a longer authorized music track.
6. Choose Projects → Save project file before changing drafts. The JSON includes the media and is unencrypted. Keep it private. Open project file restores it. IndexedDB holds only the last edit and may be cleared by a browser. File URLs may have inconsistent persistence. The editor limits each media import to 40 MB, a project import to 150 MB, and the timeline to 24 scenes of 2–30 seconds each. Keep combined files well under 100 MB because embedded data grows in JSON. Actual usable memory varies. A reload releases old media from memory.
7. Choose Export video. Prefer **WebM · smooth 30 fps** if offered. It encodes every frame with WebCodecs and offline audio. Use 720p or 540p on memory-limited phones. Other options are real-time MediaRecorder formats, including MP4 only when the browser advertises H.264 and AAC. Real-time rendering can skip frames and stops if the tab is hidden. Review the result before using Download. Projects can reopen the last render link until the page reloads or another render replaces it.

## Android-friendly MP4

For WebM, transfer the export to Windows. Get an FFmpeg build with libx264 from the Windows links at https://ffmpeg.org/download.html and put ffmpeg.exe on PATH. Drag the WebM onto convert.cmd. The output has an -android.mp4 suffix. Or run this command on any computer with that FFmpeg build.

    ffmpeg -n -i input.webm -map 0:v:0 -map 0:a:0? -vf "fps=30,format=yuv420p" -c:v libx264 -crf 18 -preset veryfast -c:a aac -b:a 160k -ar 48000 -movflags +faststart output.mp4

This keeps the exported dimensions. Converting a choppy real-time recording repeats frames. Start with smooth mode for motion quality.

## New projects

Create storyboard accepts a business, topic, script or public URL. The URL supplies a hostname only. It cannot validate a client relationship, scrape a page or automatically interact with a website. The local rule-based planner matches common buyer needs and uses the selected format. Six industry and format pairings rotate at midnight India time when opening the planner. This does not schedule any work. Scripts override template copy. The planner splits at punctuation and line breaks and divides longer lines into shorter groups. Review every line, replace generic copy and keep one CTA.

The default storyboard is rule-based. For genuine work, import authorized media. Disable the concept label only for real work you can substantiate. The simulated screens keep their own label. Use honest hooks, check any claims and keep a single call to action.

## Voice studio

Choose Voice → Generate local narration. Adjust individual lines, pace and pauses. Listen, then choose Apply to timeline or Download WAV. Longer lines extend scene durations when applied. After reordering, rewriting or retiming scenes, regenerate or reimport the track because it spans the full timeline. Saving a project includes its applied audio. For the best experience use a modern desktop on Wi-Fi. Switch to an existing recording on low-memory devices.

The optional local engine downloads roughly 120 MB from jsDelivr and Hugging Face, which receive network metadata. Browser caching varies. The worker checks pinned JavaScript and WebAssembly runtime hashes. Kokoro processes the text locally and uses am_michael. No speech API or per-minute quota is involved. See https://huggingface.co/hexgrad/Kokoro-82M and https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX for model information and KOKORO-LICENSE.txt for Apache 2.0. Check usage permissions for your material and market. No model weights are bundled.

Fish Audio is restricted to a personal development audition on the configured HTTPS site with the server function installed. The form sends your own key, test text and optional authorized voice ID through the same-origin function to Fish. The code does not log or save them. Network providers may process or retain submitted data. Use no confidential content. Never put credentials in Git or project files. The function pins s3-pro-free, caps text at 240 characters and does not retry. Account quota is unknown. If the free model or eligibility changes, leave this feature unused. Fish output cannot enter the timeline via this tool. Review https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits and https://fish.audio/terms/ before use.

## Optional free hosting for Android

Local use is the default. Netlify explicitly allows commercial projects on Free. Its credit-based Free plan lists 300 credits each billing month and a hard limit. Projects may pause when the allowance is used. Check the active team is on Free before deploying. Do not upgrade, activate billing, enable recharge or add paid services. If the terms change, keep using the local file.

Keep the Netlify project private with team login required for all deploys. This edition depends on Netlify Functions and Blobs. A static drag-and-drop upload alone cannot provide the hosted account. Use the existing site to preserve the encrypted key record. Use Node 22.12+ and npm ci for server dependencies and tests. The private ZIP’s netlify/lib/account.mjs contains only email digests configured for the existing owner and login. Keep this ZIP private. For a clean source checkout, run python configure.py and enter only the Netlify owner email and intended app email. Never enter passwords in this script. Changing an active account ID can prevent decryption.

Deploy the built dist directory, netlify.toml, package.json, package-lock.json and netlify directory together with a Netlify build. Keep the publish path set to dist. Confirm private access before using the site. Never upload the entire personal archive. Keep the original deployment, browser data, official project and external backups under your control. Private deployment is manual and separate from the public source repository.

- Commercial use https://www.netlify.com/knowledge-base/migrate-to-netlify-from-vercel/
- Plan limits https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- Manual deployment https://docs.netlify.com/manage/projects/add-new-project/

## Rebuild and verify

The readable HTML, CSS, JavaScript and assets are in src. Edit plan.js for the planner, draw.js for motion, editor.js for project controls, media.js for capture and sound, encoder.js for smooth WebM and export.js for download and fallback recording. From the extracted folder run python build.py with Python 3.9 or later. Rebuild dist before pushing changes. No third-party packages are needed to build. Only the personal package includes the three local assets needed for python build.py --private. Never publish .local, drafts, source media or rendered outputs. Use Node 20 or later to run node tests/planner.cjs, node tests/agent.cjs and node tests/fish.mjs. After npm ci, also run node tests/vault.mjs. See TESTS.md for the validation record.

## Optional local batch agent

With Node.js 18 or later, run the following in the extracted folder. Use an empty destination each time. The command writes six distinct editable project files for today in IST plus a review list. It does not render or publish them. Open a .motion.json file in Projects. It refuses to overwrite existing files.

    node agent.cjs drafts-01

To integrate your own fully offline text model, append the path to your own trusted executable and its arguments after the folder name. The agent starts the executable directly without a shell. The executable must read a text prompt from standard input and print only a JSON array of six objects with title and caption strings. See agent.cjs for lengths. No model, external API or billing connection is installed. Verify model rights and disable network use in your runner before using it. Do not pass keys. A missing runner, timeout, rejected output or invalid JSON returns to templates. The review list records the path used per draft. Automated checks cannot determine if a claim is true. Human review is required before using any story.

    node tests/agent.cjs

