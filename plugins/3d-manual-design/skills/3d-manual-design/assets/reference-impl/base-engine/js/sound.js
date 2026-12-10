// 효과음 — 외부 파일 없이 WebAudio로 합성
let ctx = null, enabled = true, hum = null;
const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; };

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slide = 0) {
  const a = ac(); if (!a || !enabled) return;
  const t = a.currentTime + when;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}

export const Sound = {
  set enabled(v) { enabled = v; if (!v) this.hum(false); },
  get enabled() { return enabled; },
  unlock() { ac(); },
  tap() { tone(880, 0.07, 'triangle', 0.08); },
  beep() { tone(1560, 0.09, 'square', 0.035); },
  move() { tone(320, 0.18, 'sine', 0.06, 0, 1.6); },
  success() { tone(784, 0.14, 'triangle', 0.09); tone(1175, 0.22, 'triangle', 0.09, 0.1); },
  wrong() { tone(196, 0.16, 'sawtooth', 0.05); tone(160, 0.2, 'sawtooth', 0.05, 0.08); },
  complete() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, i * 0.09)); },
  hum(on) {
    if (!on && !hum) return;
    if (on && (hum || !enabled || !ctx)) return;
    const a = ac();
    if (!on || !enabled || !a) { if (hum) { hum.g.gain.setTargetAtTime(0, a ? a.currentTime : 0, 0.1); const h = hum; setTimeout(() => { try { h.o.stop(); h.o2.stop(); } catch {} }, 400); hum = null; } return; }
    if (hum) return;
    const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 52; o2.type = 'triangle'; o2.frequency.value = 104;
    f.type = 'lowpass'; f.frequency.value = 260;
    g.gain.value = 0; g.gain.setTargetAtTime(0.035, a.currentTime, 0.3);
    o.connect(f); o2.connect(f); f.connect(g).connect(a.destination); o.start(); o2.start();
    hum = { o, o2, g };
  },
};
