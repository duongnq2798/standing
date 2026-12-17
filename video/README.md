# The demo video

The submission video (1 min 37 s, 1920 × 1080, [on YouTube](https://youtu.be/rXI_oWPnk4s)), made from a real screen recording of the app on Stellar testnet. Nothing in it is mocked: each transaction it shows was sent to the testnet contract during the recording, and the last scene opens the cancel transaction on Stellar Expert.

| Part | Where | Made with |
|---|---|---|
| Screen footage | `public/footage.mp4` (not committed, 80 MB) | Playwright, driving Chrome through the app ([`apps/web/e2e/record-demo.spec.ts`](../apps/web/e2e/record-demo.spec.ts)) |
| Narration | `public/voice/*.mp3`, text in [`src/script.ts`](src/script.ts) | ElevenLabs text to speech, voice "Eric" |
| Music | `public/music.mp3` | ElevenLabs music, instrumental |
| Edit | [`src/Demo.tsx`](src/Demo.tsx), [`src/timeline.ts`](src/timeline.ts) | Remotion |

**What the recording uses in place of Varial (formerly Freighter).** The dev build accepts a test wallet ([`apps/web/e2e/wallet.ts`](../apps/web/e2e/wallet.ts)): a testnet key held by the Playwright process signs each transaction and hands the page only the signed transaction, as Freighter would. The video says so on screen in each scene that signs.

## Make it again

From the repository root, with the Stellar CLI identities from the README:

```bash
# 1. the keeper and the app (the keeper charges period 2 by itself)
KEEPER_SECRET="$(stellar keys show standing-deployer)" pnpm demo
# 2. in another terminal: record (about 3 minutes; it subscribes, waits for the keeper's charge, cancels)
RECORD_DIR=/tmp/standing-rec STANDING_E2E_SECRET="$(stellar keys show standing-alice)" \
  pnpm --filter @standing/web exec playwright test record-demo --headed
# 3. turn the recording into footage, then render
cd video && npm i
node scripts/frames-to-mp4.mjs /tmp/standing-rec      # public/footage.mp4 and src/markers.json
ELEVENLABS_API_KEY=... node scripts/generate-audio.mjs [--music] [--force]   # only to change the narration or music
npx remotion render StandingDemo out/standing-demo-raw.mp4 --crf=16
ffmpeg -i out/standing-demo-raw.mp4 -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -movflags +faststart out/standing-demo.mp4
```

`src/markers.json` holds when each scene started in the recording; the timeline fits each scene to its narration from it, and shows the wait for period 2 as a labelled time-lapse. A new recording makes a new subscription, so its number (shown in the last card) changes.

Remotion is free for individuals and teams of up to three ([license](https://www.remotion.dev/docs/license)).
