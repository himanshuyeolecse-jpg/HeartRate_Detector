export class VaultAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastBeatTime = 0;
    this.lastAlertTime = 0;
  }

  // Must be called from a user gesture (e.g. clicking the consent button)
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // Subtle low-end "lub-dub" synced to live BPM and suspicion volume
  playHeartbeat(suspicion = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const volume = 0.05 + suspicion * 0.14; // Louder as suspicion rises

    const thump = (offset, freqStart, freqEnd, gainScale) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + offset + 0.09);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(volume * gainScale, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    };

    // "Lub" then softer "dub"
    thump(0, 72, 38, 1.0);
    thump(0.14, 58, 32, 0.55);
  }

  // Crisp UI tick for double-blink (YES) or speech (NO) answers
  playAnswerTick(isYes = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isYes ? 620 : 440, now);
    osc.frequency.exponentialRampToValueAtTime(isYes ? 880 : 320, now + 0.07);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // Short warning ping when suspicion crosses the red threshold
  playSuspicionAlert() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.setValueAtTime(140, now + 0.1);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  // Called every frame inside animate()
  tick(bpm, suspicion) {
    if (!this.ctx || this.muted) return;
    const nowMs = performance.now();
    const beatIntervalMs = (60 / Math.max(40, bpm)) * 1000;

    if (nowMs - this.lastBeatTime >= beatIntervalMs) {
      this.lastBeatTime = nowMs;
      this.playHeartbeat(suspicion);
    }

    if (suspicion >= 0.7 && nowMs - this.lastAlertTime >= 2600) {
      this.lastAlertTime = nowMs;
      this.playSuspicionAlert();
    }
  }
}
