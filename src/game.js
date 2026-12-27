import { VaultScene } from './scene.js';
import { VaultAudio } from './audio.js';

const canvas = document.getElementById('vault-canvas');
const vault = new VaultScene(canvas);
const audio = new VaultAudio();

// UI elements
const consentModal = document.getElementById('consent-modal');
const btnConsent = document.getElementById('btn-accept-consent');
const bpmEl = document.getElementById('hud-bpm');
const breathEl = document.getElementById('hud-breath');
const suspicionBar = document.getElementById('suspicion-fill');
const promptEl = document.getElementById('interrogator-prompt');
const waveCanvas = document.getElementById('pulse-wave');
const waveCtx = waveCanvas.getContext('2d');
const btnReset = document.getElementById('btn-reset');
const waveHistory = new Array(88).fill(0);

// 5-Question Branching Interrogation Script
// Each question reacts to whether you stay calm or spike above baseline.
const SCRIPT = {
  q1: {
    text: '1/5: "State your clearance. Were you inside Sector 7 after midnight?"',
    hint: '[Double-Blink / Key B = YES]   [Speak / Key S = NO]',
    yesNext: 'q2_pressure',
    noNext: 'q2_probe'
  },
  q2_pressure: {
    text: '2/5: "Admitting entry? Bold. Who authorized the override key?"',
    hint: '[Double-Blink / Key B = "Director K."]   [Speak / Key S = "Nobody."]',
    yesNext: 'q3_twist',
    noNext: 'q3_twist'
  },
  q2_probe: {
    text: '2/5: "The badge log says otherwise. Did someone clone your pass?"',
    hint: '[Double-Blink / Key B = YES]   [Speak / Key S = NO]',
    yesNext: 'q3_twist',
    noNext: 'q3_twist'
  },
  q3_twist: {
    text: '3/5: "Your pulse shifted. Did you notice the silent alarm trigger?"',
    hint: '[Double-Blink / Key B = YES]   [Speak / Key S = NO]',
    yesNext: 'q4_breath',
    noNext: 'q4_breath'
  },
  q4_breath: {
    text: '4/5: "Hold your breath for the ring. Are you carrying the data shard?"',
    hint: '[Double-Blink / Key B = YES]   [Speak / Key S = NO]',
    yesNext: 'q5_final',
    noNext: 'q5_final'
  },
  q5_final: {
    text: '5/5: "Last chance. Should I unlock the vault or lock you inside?"',
    hint: '[Double-Blink / Key B = UNLOCK]   [Speak / Key S = LOCK]',
    yesNext: 'END',
    noNext: 'END'
  }
};

// Game state
const state = {
  phase: 'IDLE', // 'IDLE' | 'CALIBRATING' | 'INTERROGATION' | 'ENDED'
  calibrationStart: 0,
  calibrationDurationMs: 15000,
  bpmSamples: [],
  breathSamples: [],
  baselineBpm: 72,
  baselineBreath: 14,
  bpm: 72,
  breathRate: 14,
  confidence: 1.0,
  suspicion: 0.05,
  currentNodeId: 'q1',
  recentBlinks: [],
  lastActionTime: 0,
  talkingCooldown: false,
  validationHint: ''
};

// Incoming metrics handler (SmartSpectra SDK or simulation)
function onSmartSpectraMetrics(metrics) {
  if (!metrics) return;
  if (typeof metrics.pulseRate === 'number') state.bpm = metrics.pulseRate;
  if (typeof metrics.breathingRate === 'number') state.breathRate = metrics.breathingRate;
  if (typeof metrics.confidence === 'number') state.confidence = metrics.confidence;

  // 1. Calibration phase collects resting averages
  if (state.phase === 'CALIBRATING') {
    if (state.confidence >= 0.4) {
      state.bpmSamples.push(state.bpm);
      state.breathSamples.push(state.breathRate);
    }
    return;
  }

  // 2. Interrogation phase tracks spikes & gesture answers
  if (state.phase === 'INTERROGATION') {
    if (state.confidence < 0.4) {
      promptEl.textContent = 'SYSTEM: "Step back into the light. Signal lost."';
      return;
    }

    const bpmDelta = Math.max(0, state.bpm - state.baselineBpm);
    const breathDelta = Math.max(0, state.breathRate - state.baselineBreath);
    const combinedSpike = (bpmDelta / 20) * 0.75 + (breathDelta / 8) * 0.25;
    const targetSuspicion = Math.min(1, Math.max(0.05, combinedSpike));
    state.suspicion += (targetSuspicion - state.suspicion) * 0.08;

    // Double-blink detection (2 blinks within 900ms)
    if (metrics.blinking) {
      const now = Date.now();
      state.recentBlinks.push(now);
      state.recentBlinks = state.recentBlinks.filter((t) => now - t < 900);
      if (state.recentBlinks.length >= 2) {
        state.recentBlinks = [];
        handleAnswer('YES');
      }
    }

    // Talking / lip-movement detection (debounced)
    if (metrics.talking && !state.talkingCooldown) {
      state.talkingCooldown = true;
      handleAnswer('NO');
      setTimeout(() => { state.talkingCooldown = false; }, 1800);
    }
  }
}

function showCurrentQuestion() {
  const node = SCRIPT[state.currentNodeId];
  if (!node) return;
  promptEl.textContent = `${node.text}  —  ${node.hint}`;
}

function handleAnswer(choice) {
  const now = Date.now();
  if (state.phase !== 'INTERROGATION' || now - state.lastActionTime < 1000) return;
  state.lastActionTime = now;

  audio.playAnswerTick(choice === 'YES');

  const node = SCRIPT[state.currentNodeId];
  if (!node) return;

  const nextId = choice === 'YES' ? node.yesNext : node.noNext;

  if (nextId === 'END') {
    finishInterrogation();
  } else {
    state.currentNodeId = nextId;
    showCurrentQuestion();
  }
}

function finishInterrogation() {
  state.phase = 'ENDED';
  if (state.suspicion < 0.45) {
    promptEl.textContent =
      `ACCESS GRANTED. Final Suspicion: ${Math.round(state.suspicion * 100)}%. You kept your cool.`;
  } else if (state.suspicion < 0.75) {
    promptEl.textContent =
      `HOLD FOR REVIEW. Final Suspicion: ${Math.round(state.suspicion * 100)}%. Minor anomalies detected.`;
  } else {
    promptEl.textContent =
      `VAULT LOCKED. Final Suspicion: ${Math.round(state.suspicion * 100)}%. Your pulse gave you away.`;
  }
  btnReset.classList.remove('hidden');
}

function resetSession() {
  state.phase = 'CALIBRATING';
  state.calibrationStart = Date.now();
  state.bpmSamples = [];
  state.breathSamples = [];
  state.recentBlinks = [];
  state.talkingCooldown = false;
  state.baselineBpm = 72;
  state.baselineBreath = 14;
  state.suspicion = 0.05;
  state.currentNodeId = 'q1';
  state.validationHint = '';
  waveHistory.fill(0);
  btnReset.classList.add('hidden');
}

btnReset.addEventListener('click', resetSession);

function drawPulseWave(pulseBeat, suspicion) {
  // Shift history left and push the newest beat sample
  waveHistory.shift();
  const noise = (Math.random() - 0.5) * 0.06;
  waveHistory.push(pulseBeat + noise);

  const w = waveCanvas.width;
  const h = waveCanvas.height;
  waveCtx.clearRect(0, 0, w, h);

  // Match HUD waveform color to suspicion level
  let strokeColor = '#00d9ff';
  if (suspicion >= 0.7) strokeColor = '#ff2a4b';
  else if (suspicion >= 0.4) strokeColor = '#ffaa00';

  waveCtx.beginPath();
  waveCtx.strokeStyle = strokeColor;
  waveCtx.lineWidth = 1.8;

  const step = w / (waveHistory.length - 1);
  for (let i = 0; i < waveHistory.length; i++) {
    const x = i * step;
    const y = h * 0.78 - waveHistory[i] * (h * 0.62);
    if (i === 0) waveCtx.moveTo(x, y);
    else waveCtx.lineTo(x, y);
  }
  waveCtx.stroke();
}

// Consent Gate -> starts 15-second baseline calibration
window.vaultAPI.onMetrics(onSmartSpectraMetrics);
window.vaultAPI.onStatus((status) => {
  if (!status) return;
  if (status.type === 'error') {
    console.warn('SmartSpectra status error:', status.message);
    state.validationHint = status.message || 'Sensor error — using keyboard fallback.';
    if (state.phase === 'INTERROGATION') {
      promptEl.textContent = `SYSTEM: "${state.validationHint}"`;
    }
  } else if (status.type === 'validation') {
    if (status.code === 0) {
      if (state.validationHint && state.phase === 'INTERROGATION') {
        state.validationHint = '';
        showCurrentQuestion();
      } else {
        state.validationHint = '';
      }
    } else if (status.hint) {
      state.validationHint = status.hint;
      if (state.phase === 'INTERROGATION') {
        promptEl.textContent = `SYSTEM: "${status.hint}"`;
      }
    }
  }
});

btnConsent.addEventListener('click', async () => {
  audio.init();
  consentModal.classList.add('hidden');
  state.phase = 'CALIBRATING';
  state.calibrationStart = Date.now();
  state.bpmSamples = [];
  state.breathSamples = [];

  const result = await window.vaultAPI.startSession();
  if (result.mode !== 'live') {
    console.info(
      'Running in simulation preview mode:',
      result.reason || 'no API key',
      result.message || ''
    );
  } else {
    console.info('SmartSpectra live camera session started.');
  }
});

// Keyboard preview & fallback controls for fast testing
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') {
    state.bpm = Math.min(130, state.bpm + 4);
    onSmartSpectraMetrics({ pulseRate: state.bpm });
  }
  if (e.key === 'ArrowDown') {
    state.bpm = Math.max(55, state.bpm - 4);
    onSmartSpectraMetrics({ pulseRate: state.bpm });
  }
  if (e.key.toLowerCase() === 'b') handleAnswer('YES'); // Simulate Double-Blink
  if (e.key.toLowerCase() === 's') handleAnswer('NO');  // Simulate Speaking
  if (e.key.toLowerCase() === 'm') {
    const isMuted = audio.toggleMute();
    console.info('Audio muted:', isMuted);
  }
});

// Main animation & calibration timer loop
let t = 0;
function animate() {
  requestAnimationFrame(animate);
  t += 0.016;

  // Handle 15-second calibration countdown
  if (state.phase === 'CALIBRATING') {
    const elapsed = Date.now() - state.calibrationStart;
    const remaining = Math.max(0, Math.ceil((state.calibrationDurationMs - elapsed) / 1000));
    promptEl.textContent = state.validationHint
      ? `CALIBRATING (${remaining}s) — ${state.validationHint}`
      : `CALIBRATING BASELINE (${remaining}s)... Breathe steadily and look at the core.`;

    if (elapsed >= state.calibrationDurationMs) {
      if (state.bpmSamples.length > 0) {
        state.baselineBpm =
          state.bpmSamples.reduce((a, b) => a + b, 0) / state.bpmSamples.length;
      }
      if (state.breathSamples.length > 0) {
        state.baselineBreath =
          state.breathSamples.reduce((a, b) => a + b, 0) / state.breathSamples.length;
      }
      state.phase = 'INTERROGATION';
      state.currentNodeId = 'q1';
      showCurrentQuestion();
    }
  }

  // Smooth visual pulse beat synchronized to live BPM
  const beatsPerSec = state.bpm / 60;
  const pulseBeat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * beatsPerSec)), 6);

  // Smooth breathing ring expansion
  const breathScale = 0.92 + 0.14 * Math.sin(t * (state.breathRate / 60) * Math.PI * 2);

  vault.update({
    suspicion: state.suspicion,
    breathScale,
    pulseBeat,
    confidence: state.confidence
  });

  if (state.phase === 'CALIBRATING' || state.phase === 'INTERROGATION') {
    audio.tick(state.bpm, state.suspicion);
  }

  // Update HUD
  bpmEl.textContent = `${Math.round(state.bpm)} BPM`;
  breathEl.textContent = `${Math.round(state.breathRate)} BR/m`;
  suspicionBar.style.width = `${Math.round(state.suspicion * 100)}%`;
  drawPulseWave(pulseBeat, state.suspicion);
}

animate();
