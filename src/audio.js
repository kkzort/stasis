/**
 * Cinematic Ambient Minimalist Web Audio Engine for STASIS.
 * Warm, spacious, non-fatiguing soundscape inspired by Blade Runner / Monument Valley:
 * - Soft breathing minor-9th sine/triangle pad (zero harsh sawtooth buzz)
 * - Clean, round sub-bass heartbeat groove (gentle tempo, silky low-pass)
 * - Sparse crystalline bell/kalimba harmonic plucks that evolve with Sector & Combo
 * - Dreamy underwater Low-Pass filter sweep in Stasis mode
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.lowpass = null;
    this.compressor = null;

    this.padGain = null;
    this.padOscs = [];
    this.noiseBuffer = null;

    this.muted = false;
    this.musicMuted = false;
    this.sfxMuted = false;
    this.initialized = false;
    this.inStasis = false;
    this.isPlaying = false;

    this.pulseAccumulator = 0;
    this.pulseStep = 0;
    this.heartbeatAcc = 0;
    this.beatPulse = 0; // 0..1 visual sync signal for world architecture

    // Warm D-minor 9th cinematic progression (deep, clean fundamental Hz)
    this.bassRoot = [73.42, 73.42, 65.41, 58.27]; // D2, D2, C2, Bb1
    // Sparse pentatonic crystalline melody notes (D4, F4, A4, C5, E5, G5)
    this.bellScale = [293.66, 349.23, 440.0, 523.25, 659.25, 587.33, 440.0, 392.0];
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Master chain: sources -> warm lowpass -> soft compressor -> masterGain -> destination
    this.lowpass = this.ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 14000;
    this.lowpass.Q.value = 0.7;

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 24;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.2;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.65;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicMuted ? 0 : 1.0;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxMuted ? 0 : 1.0;

    this.musicGain.connect(this.lowpass);
    this.sfxGain.connect(this.compressor);
    this.lowpass.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Soft filtered noise buffer for gentle air whoosh
    const sampleRate = this.ctx.sampleRate;
    const bufferLength = sampleRate * 1.2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferLength, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferLength; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Warm velvety ambient pad (pure sine voices in D minor 9th — no harsh harmonics)
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.045;

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 380;

    // Gentle LFO breathing on the pad filter
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    const padFreqs = [73.42, 110.0, 174.61, 220.0]; // D2, A2, F3, A3
    padFreqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = idx % 2 === 0 ? -4 : 4;

      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.42 : 0.18;

      osc.connect(g);
      g.connect(padFilter);
      osc.start();
      this.padOscs.push(osc);
    });

    padFilter.connect(this.padGain);
    this.padGain.connect(this.musicGain);

    this.initialized = true;
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (!this.initialized || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(muted ? 0 : 1.0, now, 0.04);
  }

  setSfxMuted(muted) {
    this.sfxMuted = muted;
    if (!this.initialized || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.cancelScheduledValues(now);
    this.sfxGain.gain.setTargetAtTime(muted ? 0 : 1.0, now, 0.04);
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.initialized || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, now, 0.04);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setPlaying(playing) {
    this.isPlaying = playing;
    if (!this.initialized || !this.padGain) return;
    const now = this.ctx.currentTime;
    this.padGain.gain.setTargetAtTime(playing ? 0.065 : 0.04, now, 0.35);
  }

  update(timeScale, rawDt, opts = {}) {
    this.beatPulse = Math.max(0, this.beatPulse - rawDt * 2.8);
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    const {
      combo = 1,
      sector = 1,
      stasisEnergy = 100,
      stasisActive = false,
      bossActive = false,
    } = opts;

    const now = this.ctx.currentTime;
    const stasisBlend = Math.max(0, Math.min(1, (1.0 - timeScale) / 0.95));

    // Smooth dreamy underwater Low-Pass sweep in Stasis
    const targetCutoff = 260 + Math.pow(1 - stasisBlend, 2.0) * 13740;
    this.lowpass.frequency.setTargetAtTime(targetCutoff, now, 0.055);
    this.lowpass.Q.setTargetAtTime(0.7 + stasisBlend * 1.4, now, 0.06);

    // Subtle warm pitch drift (-160 cents, smooth & non-jarring)
    const detuneShift = -160 * stasisBlend;
    for (let i = 0; i < this.padOscs.length; i++) {
      const baseDetune = i % 2 === 0 ? -4 : 4;
      this.padOscs[i].detune.setTargetAtTime(baseDetune + detuneShift, now, 0.08);
    }

    // Soft critical heartbeat only when Stasis energy < 20%
    if (this.isPlaying && stasisActive && stasisEnergy > 0 && stasisEnergy < 20) {
      this.heartbeatAcc += rawDt;
      if (this.heartbeatAcc >= 0.48) {
        this.heartbeatAcc = 0;
        this._triggerSoftHeartbeat();
      }
    } else {
      this.heartbeatAcc = 0;
    }

    // Calm, hypnotic rhythmic pulse (~105 BPM, quarter/eighth feel)
    if (this.isPlaying && !this.musicMuted) {
      const effectiveRate = 0.25 + 0.75 * timeScale;
      this.pulseAccumulator += rawDt * effectiveRate;
      const stepDuration = 0.285;
      if (this.pulseAccumulator >= stepDuration) {
        this.pulseAccumulator -= stepDuration;
        this._triggerAmbientStep(stasisBlend, combo, sector, bossActive);
      }
    }
  }

  _triggerAmbientStep(stasisBlend, combo, sector, bossActive = false) {
    const now = this.ctx.currentTime;
    const step = this.pulseStep++;
    const barIndex = Math.floor(step / 8) % this.bassRoot.length;
    const beatInBar = step % 8;
    const pitchRatio = Math.pow(2, (-1.6 * stasisBlend) / 12);

    // 1) Round, warm sub-bass pulse on beats 0 and 4 (+ beats 2 & 6 during Boss)
    if (beatInBar === 0 || beatInBar === 4 || (bossActive && (beatInBar === 2 || beatInBar === 6))) {
      this.beatPulse = beatInBar === 0 ? 1.0 : 0.55;
      const freq = this.bassRoot[barIndex] * pitchRatio;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const peak = beatInBar === 0 ? 0.16 : 0.1;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.52);
    }

    // 2) Very soft muted rim/brush tick on off-beats in Sector 2+
    if ((sector >= 2 || combo >= 3) && (beatInBar === 2 || beatInBar === 6) && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 2.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.06);
    }

    // 3) Sparse crystalline Rhodes/bell pluck (soothing, cinematic, never repetitive)
    if (beatInBar === 0 || beatInBar === 3 || (combo >= 3 && beatInBar === 6)) {
      const noteIdx = (barIndex * 2 + beatInBar) % this.bellScale.length;
      const freq = this.bellScale[noteIdx] * pitchRatio;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const amp = combo >= 4 ? 0.042 : 0.028;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.76);
    }

    // 4) Soft crystalline octave arpeggio layer on Combo x3+
    if (combo >= 3 && (beatInBar === 2 || beatInBar === 5 || (combo >= 6 && beatInBar === 7))) {
      const noteIdx = (barIndex * 3 + beatInBar) % this.bellScale.length;
      const freq = this.bellScale[noteIdx] * 2 * pitchRatio;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.018, now + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  _triggerSoftHeartbeat() {
    if (this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(58, now);
    o.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.18);
  }

  playStasisTransition(entering) {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    if (this.inStasis === entering) return;
    this.inStasis = entering;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';

    if (entering) {
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    } else {
      osc.frequency.setValueAtTime(85, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    }

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playJump() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playNearMiss(combo = 1, isPerfect = false) {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;

    // Gentle silky air whoosh
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.0;
      bp.frequency.setValueAtTime(600, now);
      bp.frequency.exponentialRampToValueAtTime(isPerfect ? 2800 : 2200, now + 0.09);
      bp.frequency.exponentialRampToValueAtTime(600, now + 0.2);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.14, now + 0.035);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.compressor);
      noise.start(now);
      noise.stop(now + 0.24);
    }

    // Pure crystalline chime chord (pentatonic climb with combo)
    const semitoneBoost = Math.min(combo - 1, 8) + (isPerfect ? 2 : 0);
    const root = 523.25 * Math.pow(2, semitoneBoost / 12);
    const freqs = isPerfect ? [root, root * 1.25, root * 1.5] : [root, root * 1.5];

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.022);
      gain.gain.setValueAtTime(0.001, now + idx * 0.022);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.075, now + idx * 0.022 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.022 + 0.42);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now + idx * 0.022);
      osc.stop(now + idx * 0.022 + 0.45);
    });
  }

  playOverdrive() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    [349.23, 440, 523.25, 659.25].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.1, now + i * 0.045 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.55);
      o.connect(g);
      g.connect(this.compressor);
      o.start(now + i * 0.045);
      o.stop(now + i * 0.045 + 0.58);
    });
  }

  playShieldBreak() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(380, now);
    o.frequency.exponentialRampToValueAtTime(95, now + 0.3);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.36);
  }

  playSectorTransition() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    [293.66, 440.0].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.08);
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.85);
      o.connect(g);
      g.connect(this.compressor);
      o.start(now + i * 0.08);
      o.stop(now + i * 0.08 + 0.9);
    });
  }

  playDash() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(280, now);
    o.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.22);
  }

  playShard() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.03);
      g.gain.setValueAtTime(0.001, now + i * 0.03);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.03 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.03 + 0.28);
      o.connect(g);
      g.connect(this.compressor);
      o.start(now + i * 0.03);
      o.stop(now + i * 0.03 + 0.3);
    });
  }

  playBossBeam() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(180, now);
    o.frequency.exponentialRampToValueAtTime(64, now + 0.36);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.42);
  }

  playGlassShatter() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    [1318, 1760, 2093, 2637].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.018);
      o.frequency.exponentialRampToValueAtTime(f * 0.9, now + i * 0.018 + 0.25);
      g.gain.setValueAtTime(0.001, now + i * 0.018);
      g.gain.linearRampToValueAtTime(0.085, now + i * 0.018 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.018 + 0.26);
      o.connect(g);
      g.connect(this.compressor);
      o.start(now + i * 0.018);
      o.stop(now + i * 0.018 + 0.28);
    });
  }

  playRewind() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, now);
    o.frequency.exponentialRampToValueAtTime(660, now + 0.62);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.68);
  }

  playInvert() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(330, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.5);
  }

  playCrash() {
    if (!this.initialized || !this.ctx || this.muted || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.lowpass.frequency.setTargetAtTime(12000, now, 0.03);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.52);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.42, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    sub.connect(subGain);
    subGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.6);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 0.38);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.22, now + 0.012);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.compressor);
      noise.start(now);
      noise.stop(now + 0.44);
    }
  }
}
