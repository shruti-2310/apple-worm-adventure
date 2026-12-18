// Procedural audio (WebAudio): every sound and the music loop are synthesised here, so there are no
// copied/copyrighted assets. Preferences persist in localStorage.
import { storageKey } from '../config/gameConfig';

const KEY = storageKey('audio');
const prefs = { music: true, sound: true };
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {
  /* ignore */
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
};
const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const getPrefs = () => ({ ...prefs });

let ctx = null;
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { dur = 0.12, type = 'sine', vol = 0.12, delay = 0, to = null } = {}) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
const arp = (notes, step = 0.08, opts = {}) => notes.forEach((n, i) => tone(n, { delay: i * step, ...opts }));

const SFX = {
  click: () => tone(520, { dur: 0.06, type: 'triangle', vol: 0.1 }),
  move: () => tone(210, { dur: 0.05, type: 'sine', vol: 0.05 }),
  blocked: () => tone(120, { dur: 0.09, type: 'square', vol: 0.05 }),
  apple: () => arp([660, 990], 0.07, { type: 'triangle', dur: 0.1 }),
  golden: () => arp([784, 988, 1319, 1568], 0.06, { type: 'triangle', dur: 0.12 }),
  portal: () => tone(300, { dur: 0.5, type: 'sine', to: 1200, vol: 0.14 }),
  fail: () => tone(330, { dur: 0.45, type: 'sawtooth', to: 70, vol: 0.1 }),
  revive: () => arp([392, 523, 659, 784, 1047], 0.07, { type: 'triangle', dur: 0.16 }),
  booster: () => arp([440, 660, 880], 0.06, { type: 'square', vol: 0.06 }),
  hint: () => arp([880, 1175], 0.09, { type: 'sine', dur: 0.2 }),
  coin: () => arp([1319, 1760], 0.06, { type: 'square', vol: 0.06, dur: 0.1 }),
  double: () => arp([523, 659, 784, 1047, 1319], 0.06, { type: 'triangle', dur: 0.14 }),
  complete: () => arp([523, 659, 784, 1047, 784, 1047, 1319], 0.1, { type: 'triangle', dur: 0.22 }),
  star: () => tone(1047, { dur: 0.25, type: 'triangle', vol: 0.12 }),
  achievement: () => arp([659, 784, 988, 1319], 0.09, { type: 'triangle', dur: 0.2 }),
};
export function play(name) {
  if (prefs.sound && SFX[name]) SFX[name]();
}

// Music: gentle pentatonic loop scheduled with a look-ahead timer.
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
const PATTERN = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 4];
let timer = null;
let step = 0;
function startMusic() {
  if (timer || !prefs.music) return;
  const c = ensure();
  if (!c) return;
  timer = setInterval(() => {
    const n = SCALE[PATTERN[step % PATTERN.length]];
    tone(n, { dur: 0.35, type: 'sine', vol: 0.035 });
    if (step % 4 === 0) tone(n / 2, { dur: 0.7, type: 'triangle', vol: 0.03 });
    step++;
  }, 380);
}
function stopMusic() {
  clearInterval(timer);
  timer = null;
}
export function setMusic(on) {
  prefs.music = on;
  save();
  on ? startMusic() : stopMusic();
  listeners.forEach((f) => f());
}
export function setSound(on) {
  prefs.sound = on;
  save();
  listeners.forEach((f) => f());
}
// Browsers block audio until a gesture: start the music loop on the first interaction.
export function unlockAudio() {
  ensure();
  if (prefs.music) startMusic();
}
