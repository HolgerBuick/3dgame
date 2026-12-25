// The sticker album: every motif solved by the player, with its best stars, and a few achievements.
const read = () => { try { return JSON.parse(localStorage.getItem('cubeswap-album')) || {}; } catch { return {}; } };
const write = a => { try { localStorage.setItem('cubeswap-album', JSON.stringify(a)); } catch {} };

// album[motif] = {n: times solved, stars, level: highest, modes: []}; album._streak = longest run of daily puzzles
export function stickers(done){
  const a = read();
  for (const m of done) a[m] ||= {n:1, stars:0, level:0, modes:[]};        // solved before the album existed
  return a;
}
const entries = a => Object.entries(a).filter(([k]) => k[0] !== '_');

export const ACHIEVEMENTS = [
  {id:'first',   icon:'🌱', en:'First picture',       de:'Erstes Bild',          has:a => entries(a).length >= 1},
  {id:'ten',     icon:'📚', en:'Ten pictures',        de:'Zehn Bilder',          has:a => entries(a).length >= 10},
  {id:'half',    icon:'🌗', en:'Half the album',      de:'Halbes Album',         has:a => entries(a).length >= 32},
  {id:'all',     icon:'👑', en:'Full album',          de:'Volles Album',         has:(a, all) => all.every(m => a[m])},
  {id:'perfect', icon:'⭐', en:'Three stars',         de:'Drei Sterne',          has:a => entries(a).some(([, e]) => e.stars === 3)},
  {id:'master',  icon:'🌟', en:'Ten times 3 stars',   de:'Zehnmal drei Sterne',  has:a => entries(a).filter(([, e]) => e.stars === 3).length >= 10},
  {id:'top',     icon:'🧗', en:'Level 10',            de:'Level 10',             has:a => entries(a).some(([, e]) => e.level >= 10)},
  {id:'heavy',   icon:'🌀', en:'Super Heavy solved',  de:'Super Heavy gelöst',   has:a => entries(a).some(([, e]) => e.modes.includes('heavy'))},
  {id:'rubik',   icon:'🟧', en:'Layer turner',        de:'Schichtendreher',      has:a => entries(a).some(([, e]) => e.modes.includes('rubik'))},
  {id:'week',    icon:'📅', en:'7 days in a row',     de:'7 Tage in Folge',      has:a => (a._streak || 0) >= 7}
];
export const earned = (a, all) => ACHIEVEMENTS.filter(x => x.has(a, all));

// notes a solved puzzle; says whether the picture is new and which achievements it brought
export function addSticker(done, all, {motif, stars = 0, level, mode, streak = 0}){
  const a = stickers(done), before = new Set(earned(a, all).map(x => x.id)), fresh = !a[motif];
  const e = a[motif] ||= {n:0, stars:0, level:0, modes:[]};
  e.n++; e.stars = Math.max(e.stars, stars); e.level = Math.max(e.level, level); if (!e.modes.includes(mode)) e.modes.push(mode);
  a._streak = Math.max(a._streak || 0, streak); write(a);
  return {fresh, achievements:earned(a, all).filter(x => !before.has(x.id))};
}
