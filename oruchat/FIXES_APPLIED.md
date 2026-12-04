# OruChat call fixes

This package contains a reviewed update to `src/App.jsx`.

Changes:
- Fixed the malformed nested `if / else if` structure in call signaling that prevented the app from compiling.
- Separated call channel subscriptions from presence/message subscriptions.
- Stabilized chat loading so opening another chat does not unnecessarily rebuild all friend call channels.
- Waits for a call channel to reach `SUBSCRIBED` before sending an offer or answer.
- Queues ICE candidates until the remote description is ready.
- Adds WebRTC connection-state diagnostics in the browser console.
- Adds front/back camera switching for video calls using `RTCRtpSender.replaceTrack`.
- Adds basic Web Audio tones for incoming messages and calls.

## Apply and deploy

1. Keep your existing `.env` file locally. It is intentionally not included in this ZIP.
2. Run `npm ci`.
3. Run `npm run build`.
4. If the build succeeds, commit the project to GitHub and wait for GitHub Actions to finish.
5. Test calls using two different accounts and devices.

## Important limitations

- A STUN server is configured. Some mobile networks, office Wi-Fi networks, and carrier NATs require a TURN server for reliable calls. If the browser console reports ICE/connection failure, configure a TURN service and add its credentials to the RTCPeerConnection `iceServers` list.
- Browser sound playback may require a prior user interaction and notification permission. Background browser notification delivery also depends on browser/device settings.
- Camera switching depends on the device exposing both cameras and granting camera permission.
- The ZIP was prepared in an environment that could not reach `registry.npmjs.org`, so `npm ci` / `npm run build` could not be completed here. Run those commands on your Windows PC before deploying.
