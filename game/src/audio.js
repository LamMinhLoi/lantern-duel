// Synthesized festival sounds with WebAudio: no audio files, no network.
// A soft pentatonic pluck for cards, a drum thump for hits, chimes for
// mending, and little arpeggios for victory and defeat.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.18, type = 'triangle', gain = 0.12, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function thump(at = 0, gain = 0.2) {
  tone(96, { at, dur: 0.22, type: 'sine', gain, slide: -52 });
}

export const sfx = {
  draw() { tone(659, { dur: 0.09, gain: 0.05 }); tone(880, { at: 0.05, dur: 0.09, gain: 0.04 }); },
  play() { tone(523, { dur: 0.12, gain: 0.08 }); tone(784, { at: 0.06, dur: 0.14, gain: 0.07 }); },
  strike(big = false) { thump(0, big ? 0.3 : 0.2); tone(big ? 196 : 262, { dur: 0.2, type: 'sawtooth', gain: 0.05, slide: -80 }); },
  blocked() { tone(1175, { dur: 0.1, type: 'square', gain: 0.035 }); tone(1568, { at: 0.05, dur: 0.12, type: 'square', gain: 0.03 }); },
  shield() { tone(392, { dur: 0.16, gain: 0.07 }); tone(587, { at: 0.07, dur: 0.18, gain: 0.06 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.2, gain: 0.06 })); },
  kindle() { tone(880, { dur: 0.1, gain: 0.05, slide: 440 }); },
  chain() { [784, 988, 1175].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.14, gain: 0.06 })); },
  turn() { tone(440, { dur: 0.1, gain: 0.05 }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.11, dur: 0.34, gain: 0.09 })); thump(0.44, 0.16); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { at: i * 0.16, dur: 0.36, gain: 0.08 })); },
  click() { tone(740, { dur: 0.05, gain: 0.04 }); },
};
