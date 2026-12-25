// Small sounds made on the spot (no files). Browsers allow them only after the first touch or click.
let ctx = null, on = true;
try { on = localStorage.getItem('cubeswap-sound') !== '0'; } catch {}
export const soundOn = () => on;
export function setSound(v){ on = v; try { localStorage.setItem('cubeswap-sound', v ? '1' : '0'); } catch {} }
export function unlockSound(){
  if (!on) return;
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {}
}
// one soft tone: from frequency f0 to f1 within `len` seconds, `when` seconds from now
function tone(f0, f1, len, vol, when = 0, type = 'sine'){
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
}
const SOUNDS = {
  select:() => tone(620, 700, .07, .06),
  swap:() => { tone(330, 520, .16, .07); tone(520, 330, .16, .05); tone(900, 600, .05, .05, .36, 'triangle'); },
  turn:() => { tone(220, 140, .09, .09, 0, 'triangle'); tone(1200, 800, .03, .03); },           // the click of a layer
  loose:() => tone(180, 320, .18, .07),
  solved:() => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .5, .08, i*.11)),
  no:() => tone(160, 120, .14, .08, 0, 'triangle')
};
export function play(name){ if (on && ctx && ctx.state === 'running') SOUNDS[name](); }
