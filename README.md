# HeartRate_Detector
**SIGNAL: The Silent Vault** is a contactless, camera-driven 3D stealth-interrogation game built with **Electron**, **Three.js**, the **Web Audio API**, and the **Presage SmartSpectra Node.js/Electron SDK**.
Here is the updated `README.md` for **SIGNAL: The Silent Vault**, reflecting the **live mirrored corner webcam feed** (`getUserMedia` with `audio: false`), the **explicit post-consent camera activation**, and the **Electron media permission handler**:

```markdown
# SIGNAL: The Silent Vault

> *You can lie with your voice. Can you lie with your body?*

**SIGNAL: The Silent Vault** is a contactless, camera-driven 3D stealth-interrogation game built with **Electron**, **Three.js**, the **Web Audio API**, and the **Presage SmartSpectra Node.js/Electron SDK**.

Instead of pressing keys or clicking buttons, you face an AI security interrogator inside a dark vault where your **live camera feed and surface signals**—pulse rate, breathing pace, blinks, speech activity, and lighting confidence—drive the gameplay, lighting, audio, and final verdict.

Built for the **Presage SmartSpectra SDK Challenge (Round Two)**.

---

## Features

- **Live Mirrored Camera Sensor (PIP):** Activates a live corner webcam preview (`LIVE SENSOR`) *strictly after* explicit user consent so you can confirm lighting and framing in real time. Audio capture is disabled (`audio: false`).
- **Multi-Signal Gameplay:** Combines pulse rate, breathing pace, double-blink/speech detection, and signal confidence into a single interrogation loop.
- **15-Second Baseline Calibration:** Captures your resting BPM and breathing rate before questioning begins so spikes are measured relative to *you*.
- **5-Question Branching Script:** Answer interrogation prompts hands-free using natural gestures (double-blink or speaking out loud).
- **Reactive 3D Vault & HUD:** Lightweight Three.js scene with dynamic lighting (`cyan → amber → red`), a breathing pacing ring, and a live scrolling pulse waveform canvas.
- **Zero-Asset Procedural Audio:** Web Audio API synthesizes a live *lub-dub* heartbeat synced to your BPM, confirmation ticks, and high-suspicion alerts—no external audio files required.
- **One-Click Session Reset:** Immediately clears all numeric samples and restarts baseline calibration.
- **Built-in Simulation Mode:** Test the full 3D scene, audio, and interrogation flow with keyboard shortcuts even without a webcam or API key.

---

## Tech Stack

- **Desktop Shell:** Electron (`>= 28`)
- **Camera Capture:** WebRTC `navigator.mediaDevices.getUserMedia` (`video: true`, `audio: false`)
- **Biometric / Signal Layer:** `@smartspectra/node-sdk` (Main, Preload, Renderer bridges)
- **3D Rendering:** Three.js (lightweight, runs smoothly on integrated graphics)
- **Audio:** Native Web Audio API
- **Config:** `dotenv`

---

## Setup & Installation

### Prerequisites
- **Node.js** `>= 20`
- A working webcam (optional if using keyboard simulation mode)
- A **Presage SmartSpectra API key** from `physiology.presagetech.com`

### 1. Clone & Install
```bash
git clone [https://github.com/](https://github.com/)<your-username>/signal-vault.git
cd signal-vault
npm install

```

> *Note:* `npm install` downloads the pre-built native runtime packages for supported platforms; only the package matching your OS loads at runtime.

### 2. Configure Environment

Copy `.env.example` to `.env` and add your API key:

```env
PRESAGE_API_KEY=your_api_key_here

```

### 3. Electron Camera Permissions

Ensure your `electron/main.js` permits local `media` requests so the corner webcam feed loads smoothly:

```javascript
mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
  if (permission === 'media') callback(true);
  else callback(false);
});

```

### 4. Run the App

```bash
npm start

```

---

## Controls

### Live Camera Mode (SmartSpectra SDK)

| Action | Signal |
| --- | --- |
| **Start Camera & Enter Vault** | Click **Grant Camera Access & Enter Vault** on the consent modal |
| **YES / First Option** | Deliberate **double-blink** (2 blinks within 900ms) |
| **NO / Second Option** | **Speak** out loud (lip/speech activity — no mic audio recorded) |
| **Raise / Lower Suspicion** | Live **pulse rate & breathing** relative to your 15s baseline |
| **Signal Recovery** | Stay centered and well-lit in the corner `LIVE SENSOR` preview |

### Keyboard Preview / Fallback Controls

| Key | Action |
| --- | --- |
| `Arrow Up` / `Arrow Down` | Simulate pulse BPM spike or calm down |
| `B` | Simulate a double-blink (`YES`) |
| `S` | Simulate speaking (`NO`) |
| `M` | Toggle mute for synthesized Web Audio |

---

## Project Structure

```text
signal-vault/
├── package.json
├── .env.example
├── electron/
│   ├── main.js          # Electron main process, media permission handler + SmartSpectra bridge
│   └── preload.js       # Safe IPC bridge to renderer
└── src/
    ├── index.html       # Consent gate, corner live camera PIP, HUD, pulse waveform canvas
    ├── style.css        # Interrogation room UI & mirrored camera styling
    ├── audio.js         # Zero-asset Web Audio API heartbeat & SFX engine
    ├── scene.js         # Lightweight Three.js vault scene & reactive lighting
    └── game.js          # Camera startup/teardown, 15s calibration, branching script & signal loop

```

---

## Privacy, Consent & Non-Medical Notice

* **Explicit Consent First:** On launch, the camera is **off**. A clear consent modal explains camera usage before `getUserMedia()` is ever called.
* **No Microphone Access:** Camera capture explicitly sets `audio: false`—no voice or room audio is ever requested, captured, or recorded.
* **Local In-Memory Processing Only:** The live corner webcam feed and SmartSpectra SDK process frames locally in memory and immediately discard them. **No video, screenshots, or images are saved to disk or uploaded.**
* **Clean Camera Release:** Closing the app window immediately stops all active media tracks (`track.stop()`), releasing the webcam hardware right away.
* **Ephemeral Session Metrics:** Only temporary numeric values (BPM, breathing rate, suspicion level, blink/talking triggers) exist in memory during a session. Clicking **Play Again / Reset Session** clears them immediately.
* **Entertainment Only (Not Medical):** SIGNAL: The Silent Vault is strictly a game and interactive experience. It does **not** diagnose, monitor, treat, or make medical decisions of any kind.

---

## License

MIT

```

<ElicitationsGroup message="What would you like to finish next before submitting Signal Vault?">
  <Elicitation label="Write the final DEV submission post & privacy section" query="Draft a complete, competition-ready DEV submission post for SIGNAL: The Silent Vault including the required camera consent, storage, retention, deletion, and SDK telemetry disclosures."/>
  <Elicitation label="Add a face-frame guide overlay on the camera feed" query="Add a subtle glowing targeting reticle overlay over the corner camera feed in Signal Vault so players know where to center their face."/>
</ElicitationsGroup>

```
