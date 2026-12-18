// Procedural WebAudio: soft plucks for cards, a low thud for clashes,
// and a little lantern-chime arpeggio when you win. No audio files.

let ctx = null;
let enabled = true;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.12) {
  const ac = ensureContext();
  if (!ac || !enabled) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  amp.gain.setValueAtTime(0, ac.currentTime + start);
  amp.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.05);
}

const SUIT_NOTES = { ember: 392, tide: 329.63, grove: 440, gale: 523.25 };

export const sound = {
  toggle() { enabled = !enabled; return enabled; },
  get enabled() { return enabled; },
  deal() { tone(660, 0, 0.12, 'triangle', 0.05); tone(880, 0.06, 0.12, 'triangle', 0.04); },
  play(suit) { const f = SUIT_NOTES[suit] || 440; tone(f, 0, 0.35, 'triangle', 0.14); tone(f * 2, 0.03, 0.25, 'sine', 0.06); },
  sacrifice() { tone(220, 0, 0.3, 'sawtooth', 0.05); tone(110, 0.08, 0.4, 'sine', 0.1); },
  clash(win) {
    tone(90, 0, 0.35, 'sine', 0.22);
    tone(win ? 587.33 : 196, 0.05, 0.4, 'triangle', 0.12);
  },
  hurt() { tone(146.83, 0, 0.45, 'sawtooth', 0.07); },
  heal() { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.09, 0.4, 'sine', 0.09)); },
  win() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.13, 0.7, 'triangle', 0.13)); },
  lose() { [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, i * 0.18, 0.7, 'triangle', 0.11)); },
};
