// What makes one puzzle: picture (motif + seed), mixing (mix seed), level, mode and size (2 = small cube, otherwise 3).
// The same values give the same puzzle on every device: this is what a shared link and the puzzle of the day carry.
import { seededRandom } from './generate.js';

const MODES = ['normal', 'heavy', 'rubik'];

// runs fn with Math.random replaced by a sequence that depends only on the seed
export function withSeed(seed, fn){
  const real = Math.random; Math.random = seededRandom(seed);
  try { return fn(); } finally { Math.random = real; }
}

export const linkCode = p => [p.m, p.level, MODES.indexOf(p.mode), (p.seed >>> 0).toString(36), (p.mix >>> 0).toString(36), ...(p.size === 2 ? [2] : [])].join('.');
export function readCode(code, motifs){
  const [m, level, mode, seed, mix, size] = String(code || '').split('.');
  const p = {m, level:+level, mode:MODES[+mode], seed:parseInt(seed, 36), mix:parseInt(mix, 36), size:size === '2' ? 2 : 3};
  const ok = motifs.includes(m) && m !== 'mix' && Number.isInteger(p.level) && p.level >= 1 && p.level <= 10 && p.mode && p.seed > 0 && p.seed <= 0xffffffff && p.mix > 0 && p.mix <= 0xffffffff;
  return ok ? p : null;
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const hash = t => { let h = 2166136261; for (let i=0;i<t.length;i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; };
// one puzzle for everybody per calendar day; harder towards the weekend
export function dailyPuzzle(motifs, date = new Date()){
  const day = dayKey(date), pick = seededRandom(hash('motif' + day))();
  return {m:motifs[pick*motifs.length|0], level:[7,2,3,3,4,5,6][date.getDay()], mode:'normal', seed:hash('picture' + day), mix:hash('mix' + day), daily:day};
}

/* ---------- records ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const clock = ms => { const s = Math.max(0, Math.round(ms/1000)); return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); };
// swaps needed to sort the cubes again (cubes minus the number of cycles)
export function swapsNeeded(state){
  const seen = new Set(); let cycles = 0;
  for (let i=0;i<state.length;i++) if (!seen.has(i)){ cycles++; for (let s=i; !seen.has(s); s=state[s]) seen.add(s); }
  return state.length - cycles;
}
export const stars = (moves, par) => moves <= par ? 3 : moves <= Math.ceil(par*1.5) ? 2 : 1;
// keeps the best moves and the best time per size, mode and level; says which of them were just beaten
export function record(mode, level, moves, ms, size = 3){
  const all = read('cubeswap-best', {}), k = (size === 2 ? '2-' : '') + mode + '-' + level, old = all[k];
  const res = {first:!old, moves:!!old && moves < old.moves, time:!!old && ms < old.ms};
  all[k] = {moves:old ? Math.min(old.moves, moves) : moves, ms:old ? Math.min(old.ms, ms) : ms}; write('cubeswap-best', all);
  return {...res, best:all[k]};
}
// days in a row on which the puzzle of the day was solved
export function dailyStreak(){
  const d = read('cubeswap-daily', null), y = new Date(); y.setDate(y.getDate() - 1);
  return d && (d.last === dayKey() || d.last === dayKey(y)) ? d.streak : 0;
}
export function solveDaily(day){
  const d = read('cubeswap-daily', {last:'', streak:0}); if (day <= d.last) return d.streak;
  const y = new Date(day + 'T12:00'); y.setDate(y.getDate() - 1);
  const next = {last:day, streak:d.last === dayKey(y) ? d.streak + 1 : 1}; write('cubeswap-daily', next); return next.streak;
}
export const dailyDone = () => read('cubeswap-daily', {}).last === dayKey();
