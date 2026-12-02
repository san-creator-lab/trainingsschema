import { pad, store } from './store.js';

class RestTimer {
  constructor() {
    this.totalSec = 0;
    this.endTime = 0;
    this.pausedLeftMs = 0;
    this.state = 'idle'; // 'idle' | 'running' | 'paused' | 'done'
    this.interval = null;
    this.audioCtx = null;
    this.listeners = new Set();

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.state === 'running') {
        this._tick();
      }
    });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snap = this.snapshot();
    this.listeners.forEach(fn => fn(snap));
  }

  unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.audioCtx) this.audioCtx = new AC();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch (_) {}
  }

  _playChime() {
    const settings = store.getSettings();
    if (settings.vibrate && navigator.vibrate) {
      try { navigator.vibrate([180, 90, 180, 90, 260]); } catch (_) {}
    }
    if (settings.sound) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          if (!this.audioCtx) this.audioCtx = new AC();
          const ctx = this.audioCtx;
          if (ctx.state === 'suspended') ctx.resume();
          const now = ctx.currentTime;
          const notes = [660, 880, 1100];
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.14);
            gain.gain.setValueAtTime(0.0001, now + i * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.14 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.14);
            osc.stop(now + i * 0.14 + 0.24);
          });
        }
      } catch (_) {}
    }
    if (settings.notify && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Rust voorbij!', {
          body: 'Tijd voor je volgende set.',
          tag: 'rest-timer-done'
        });
      } catch (_) {}
    }
  }

  start(sec) {
    if (!sec || sec <= 0) return;
    this.unlockAudio();
    this.totalSec = sec;
    this.endTime = Date.now() + sec * 1000;
    this.pausedLeftMs = 0;
    this.state = 'running';
    clearInterval(this.interval);
    this.interval = setInterval(() => this._tick(), 200);
    this._tick();
  }

  addSeconds(deltaSec) {
    this.unlockAudio();
    if (this.state === 'idle' || this.state === 'done') {
      if (deltaSec > 0) this.start(deltaSec);
      return;
    }
    if (this.state === 'running') {
      const leftMs = Math.max(0, this.endTime - Date.now()) + deltaSec * 1000;
      if (leftMs <= 0) {
        this.reset();
        return;
      }
      this.endTime = Date.now() + leftMs;
      this.totalSec = Math.max(this.totalSec, Math.ceil(leftMs / 1000));
      this._tick();
    } else if (this.state === 'paused') {
      this.pausedLeftMs = Math.max(0, this.pausedLeftMs + deltaSec * 1000);
      if (this.pausedLeftMs <= 0) {
        this.reset();
        return;
      }
      this.totalSec = Math.max(this.totalSec, Math.ceil(this.pausedLeftMs / 1000));
      this._emit();
    }
  }

  togglePause() {
    this.unlockAudio();
    if (this.state === 'running') {
      this.pausedLeftMs = Math.max(0, this.endTime - Date.now());
      this.state = 'paused';
      clearInterval(this.interval);
      this._emit();
    } else if (this.state === 'paused') {
      this.endTime = Date.now() + this.pausedLeftMs;
      this.state = 'running';
      clearInterval(this.interval);
      this.interval = setInterval(() => this._tick(), 200);
      this._tick();
    }
  }

  reset() {
    clearInterval(this.interval);
    this.interval = null;
    this.state = 'idle';
    this.totalSec = 0;
    this.endTime = 0;
    this.pausedLeftMs = 0;
    this._emit();
  }

  _tick() {
    if (this.state !== 'running') return;
    const leftMs = this.endTime - Date.now();
    if (leftMs <= 0) {
      clearInterval(this.interval);
      this.interval = null;
      this.state = 'done';
      this.endTime = 0;
      this._emit();
      this._playChime();
      return;
    }
    this._emit();
  }

  snapshot() {
    let leftSec = 0;
    if (this.state === 'running') {
      leftSec = Math.max(0, Math.ceil((this.endTime - Date.now()) / 1000));
    } else if (this.state === 'paused') {
      leftSec = Math.max(0, Math.ceil(this.pausedLeftMs / 1000));
    }
    const progress = this.totalSec > 0 && (this.state === 'running' || this.state === 'paused')
      ? Math.max(0, Math.min(1, leftSec / this.totalSec))
      : (this.state === 'done' ? 0 : 0);

    let label = 'Rust';
    if (this.state === 'done') label = 'Klaar!';
    else if (this.state === 'running' || this.state === 'paused') {
      label = `${Math.floor(leftSec / 60)}:${pad(leftSec % 60)}`;
    }

    return {
      state: this.state,
      leftSec,
      totalSec: this.totalSec,
      progress,
      label
    };
  }
}

export const restTimer = new RestTimer();
