// WebAudio synth: no assets, every sound is a few oscillators. Browsers
// require a user gesture first, so the context is created lazily and
// screenshot states stay silent.
let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(300, 0.12, 'triangle', 0.05, 120),
  strike: () => { tone(180, 0.16, 'sawtooth', 0.07, -90); tone(90, 0.2, 'square', 0.05, -30); },
  crit: () => { tone(880, 0.2, 'sawtooth', 0.08, -500); tone(1320, 0.24, 'triangle', 0.06, -700); },
  miss: () => tone(520, 0.14, 'sine', 0.05, -260),
  heal: () => { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 90); },
  shield: () => tone(392, 0.2, 'triangle', 0.07, 160),
  death: () => tone(220, 0.4, 'sawtooth', 0.06, -160),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 130)),
  defeat: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.07), i * 170)),
};
