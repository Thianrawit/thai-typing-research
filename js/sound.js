const MUTE_STORAGE_KEY = 'thai_typing_sound_muted';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = this._loadMuted();
  }

  _loadMuted() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  _ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  _playTone({ freqStart, freqEnd = freqStart, duration = 0.06, type = 'sine', gain = 0.08, delay = 0 }) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playCorrect() {
    this._playTone({
      freqStart: 720,
      freqEnd: 880,
      duration: 0.045,
      type: 'sine',
      gain: 0.065,
    });
  }

  playError() {
    this._playTone({
      freqStart: 210,
      freqEnd: 145,
      duration: 0.09,
      type: 'triangle',
      gain: 0.095,
    });
  }

  playBackspace() {
    this._playTone({
      freqStart: 420,
      freqEnd: 330,
      duration: 0.035,
      type: 'sine',
      gain: 0.045,
    });
  }

  playWordComplete() {
    this._playTone({ freqStart: 523.25, duration: 0.075, type: 'sine', gain: 0.075, delay: 0 });
    this._playTone({ freqStart: 659.25, duration: 0.085, type: 'sine', gain: 0.075, delay: 0.055 });
    this._playTone({ freqStart: 783.99, duration: 0.12, type: 'sine', gain: 0.08, delay: 0.11 });
  }

  playFinish() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playTone({
        freqStart: freq,
        duration: idx === notes.length - 1 ? 0.34 : 0.12,
        type: 'sine',
        gain: 0.09,
        delay: idx * 0.095,
      });
    });
  }

  playBossDefeat() {
    this._playTone({ freqStart: 196, freqEnd: 98, duration: 0.1, type: 'triangle', gain: 0.085, delay: 0 });
    const arpeggio = [523.25, 659.25, 783.99, 1046.5];
    arpeggio.forEach((freq, idx) => {
      this._playTone({
        freqStart: freq,
        duration: idx === arpeggio.length - 1 ? 0.24 : 0.08,
        type: 'triangle',
        gain: 0.08,
        delay: 0.02 + idx * 0.06,
      });
    });
  }

  playNewRecord() {
    const chime = [587.33, 739.99, 880, 1174.66];
    chime.forEach((freq, idx) => {
      this._playTone({
        freqStart: freq,
        duration: idx === chime.length - 1 ? 0.32 : 0.095,
        type: 'sine',
        gain: 0.085,
        delay: idx * 0.075,
      });
    });
  }

  playPersonalBest() {
    this.playNewRecord();
  }

  playUltimateSkill() {
    // Punchy retro power-up chime + crisp impact tone (classroom-friendly volume)
    this._playTone({ freqStart: 440, freqEnd: 880, duration: 0.085, type: 'triangle', gain: 0.085, delay: 0 });
    this._playTone({ freqStart: 659.25, freqEnd: 1318.5, duration: 0.11, type: 'sine', gain: 0.09, delay: 0.05 });
    this._playTone({ freqStart: 220, freqEnd: 92, duration: 0.13, type: 'triangle', gain: 0.105, delay: 0.075 });
    this._playTone({ freqStart: 1046.5, duration: 0.18, type: 'sine', gain: 0.08, delay: 0.11 });
  }

  playCaneWhack() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1) Crisp rattan whip-swoosh (bandpass noise burst sweeping upward)
    const swooshLen = Math.floor(ctx.sampleRate * 0.085);
    const swooshBuf = ctx.createBuffer(1, swooshLen, ctx.sampleRate);
    const swooshData = swooshBuf.getChannelData(0);
    for (let i = 0; i < swooshLen; i += 1) {
      swooshData[i] = (Math.random() * 2 - 1) * (i / swooshLen);
    }
    const swooshSrc = ctx.createBufferSource();
    swooshSrc.buffer = swooshBuf;
    const swooshFilter = ctx.createBiquadFilter();
    swooshFilter.type = 'bandpass';
    swooshFilter.Q.setValueAtTime(2.6, now);
    swooshFilter.frequency.setValueAtTime(650, now);
    swooshFilter.frequency.exponentialRampToValueAtTime(3400, now + 0.08);
    const swooshGain = ctx.createGain();
    swooshGain.gain.setValueAtTime(0.001, now);
    swooshGain.gain.linearRampToValueAtTime(0.11, now + 0.055);
    swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    swooshSrc.connect(swooshFilter);
    swooshFilter.connect(swooshGain);
    swooshGain.connect(ctx.destination);
    swooshSrc.start(now);

    // 2) Snappy cartoon cane-slap impact ("เพียะ!") — highpass crack + pitch-drop thwack
    const slapAt = now + 0.072;
    const crackLen = Math.floor(ctx.sampleRate * 0.055);
    const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
    const crackData = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i += 1) {
      crackData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / crackLen, 2);
    }
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    crackFilter.frequency.setValueAtTime(1400, slapAt);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.16, slapAt);
    crackGain.gain.exponentialRampToValueAtTime(0.001, slapAt + 0.055);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(ctx.destination);
    crackSrc.start(slapAt);

    this._playTone({
      freqStart: 520,
      freqEnd: 115,
      duration: 0.085,
      type: 'triangle',
      gain: 0.11,
      delay: 0.072,
    });
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(this.muted));
    } catch {
      // Ignore storage errors
    }
    if (!this.muted) {
      this.playCorrect();
    }
    return this.muted;
  }
}

export const soundEngine = new SoundEngine();
