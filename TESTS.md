# MotionForge AI · release checks

## Original renderer checks

- Desktop Linux Chrome rendered the editor over a localhost origin. Checked the controls in a 390-pixel-wide browser frame. The mock devices are 2D canvas graphics.
- The integration test loaded the bundled JPEG and MP3 as separate File objects via the app's input change handlers. It edited the caption, observed playback advance beyond two seconds, paused, and selected 1080p smooth export. This tests file processing independently of the operating system picker.
- The actual browser output was a 19,996,989-byte WebM. FFprobe decoded 900 VP8 frames in 30 seconds at 1080 × 1920 with 48 kHz stereo Opus. Inspected representative frames and corrected a confirmation text positioning issue before this render.
- Converted that WebM with FFmpeg 7.1.6 to H.264, 4:2:0, progressive 30 fps and AAC stereo. Full decode reported 900 video frames and 30.019 seconds including audio padding. Audio peak was approximately −3.9 dBFS and mean −19.1 dBFS. Listened through the example. Includes an instrumental bed, noise sweeps and tap effects. No speech.
- Separate standalone test opened the agent's fitness JSON through the project importer. It trimmed the project to one 2-second scene, loaded a WebM and routed an MP3 test signal through the voice input with the music slot cleared. Smooth mode rendered 60 frames at 540 × 960. The standalone Download action saved a WebM. Reload restored the edit including media. The Projects download saved parseable JSON.
- The planner test covers 11 days and 66 distinct buyer/format pairings, six per day, plus script and URL handling. The agent test exercises the local process interface with stub text responses, rejects invalid responses and verifies the template fallback and overwrite protection.

## Second release

- Clean public project in Linux desktop Chrome. Exported before first playback without imported tracks. The editor rendered 900 frames at 540 × 960, reported 10 MB and completed the browser download.
- In Chrome, generated six scenes with the browser worker, downloaded the WAV, applied it, played the timeline, exported a 30.9-second 1080 × 1920 WebM and confirmed the download. The browser reported 927 frames and 19.5 MB. Longer lines automatically extended three scenes. This is a separate run from the personal MP4.
- A six-line male voice track was generated with Kokoro locally in Node, timed and mixed with the original browser example using FFmpeg. The new personal MP4 decoded to 900 H.264 frames at 1080 × 1920 with 48 kHz stereo AAC, 30.00 seconds. Listened through the mix. Peak measured at −1.2 dBFS.
- Final mobile-width check in a desktop Chrome iframe used the complete private JSON through the importer, reloaded JPEG and narration, changed the opening caption and played back. A test that waited for exactly 00:02 timed out. Manually confirmed advancement from 00:11 to 00:17, a sync warning after editing, successful 720 × 1280 output at 900 frames and the conversion help. The full editor reopened the changed caption with both tracks after navigating away.
- Planner, agent and mocked Fish function checks passed. No live Fish credential, service eligibility or quota tested. No server-side generation of video or automatic publishing.

## Known limits

- Physical Android devices, Windows, real microphone access, user-granted display capture, direct MP4 recording were not tested. The initial browser did not offer native MP4/AAC recording. The release adds optional local speech synthesis. There is no bundled language model.
- Real-time recording dropped frames heavily in this cloud session. Smooth WebM fixed this on the test machine. Smooth mode may take longer than playback time. If it is absent, choose a lower real-time resolution, keep the app in front, and review the result.
- An embedded frame did not report a download event. The standalone browser did. Use the full page for downloads. An optional Save as or system share action depends on browser support.
- The app does not fetch, scan or record a URL automatically. Scroll and tap animations in the fictional sample are custom drawn. Bring your own photos and real portfolio recordings for other projects. Some concept styles draw only text or interface elements. Use Full frame to see a supplied asset without a mock phone.
- Copy and screen layouts are starting points. Templates share visual styles. A person must review truthfulness, timing, image and sound licenses, brand permission and mobile safe areas. Synthetic demo art and score are for review. No exclusive or third-party license clearance is claimed.

## Repeat the check

Run node tests/planner.cjs, node tests/agent.cjs and node tests/fish.mjs. Follow the README to launch. In a fresh browser profile choose Projects, load the pizza example and use Media to import an authorized JPEG. Set Framing to Photo reveal. Import an authorized MP3 in Audio. Generate speech with Voice and apply it. Edit the caption, press play and pause. Save a project and reopen it. Export smooth 1080p WebM and run the conversion command. To inspect either file run the following, replacing the filename as needed.

    ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,nb_read_frames,sample_rate,channels:format=duration input.webm
    ffmpeg -hide_banner -i input.webm -af volumedetect -f null -
