// The album: every solved motif with its stars and a sentence about it, plus the achievements.
import { ACHIEVEMENTS, stickers, earned } from './album.js';
import { t, lang } from './i18n.js';

const $ = id => document.getElementById(id);

export function initAlbum(g){
const {ALL_MOTIFS, MOTIF_NAME, spriteAt, fact, pickMotif, endTour} = g;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
function openAlbum(){
  endTour();
  const a = stickers(g.doneMotifs), got = new Set(earned(a, ALL_MOTIFS).map(x => x.id)), body = $('albumbody');
  body.textContent = ''; $('albumcount').textContent = t('{k} of {n}', {k:ALL_MOTIFS.filter(m => a[m]).length, n:ALL_MOTIFS.length});
  const badges = el('div', 'badges');
  for (const x of ACHIEVEMENTS) badges.appendChild(el('span', got.has(x.id) ? 'got' : '', x.icon + ' ' + x[lang]));
  body.appendChild(badges);
  for (const g of $('motif').querySelectorAll('optgroup')){
    const list = [...g.querySelectorAll('option')].map(o => o.value).filter(m => ALL_MOTIFS.includes(m)); if (!list.length) continue;
    body.appendChild(el('h4', '', g.label));
    const grid = el('div', 'grid');
    for (const m of list){
      const e = a[m], b = el('button', 'card' + (e ? '' : ' open')), pic = el('i');
      pic.style.backgroundPosition = spriteAt(m); b.append(pic, el('span', '', MOTIF_NAME[m]), el('em', '', e && e.stars ? '★'.repeat(e.stars) : ''));
      b.onclick = () => showCard(m, e); grid.appendChild(b);
    }
    body.appendChild(grid);
  }
  $('card').hidden = true; $('album').hidden = false;
}
function showCard(m, e){
  const c = $('cardbox'); c.textContent = '';
  const pic = el('i'); pic.style.backgroundPosition = spriteAt(m);
  const play_ = el('button', 'go', t('Play this picture')); play_.onclick = () => { if (g.inProgress() && !confirm(t('Start a new puzzle?'))) return; closeAlbum(); pickMotif(m); };
  const back = el('button', '', t('Back')); back.onclick = () => { $('card').hidden = true; };
  c.append(pic, el('h3', '', MOTIF_NAME[m]), el('p', '', e ? fact(m) : t('Solve this picture to learn something about it.')));
  if (e) c.append(el('small', '', t(e.n === 1 ? 'Solved once' : 'Solved {n} times', {n:e.n})));
  c.append(play_, back); $('card').hidden = false;
}
const closeAlbum = () => { $('album').hidden = true; };
$('albumbtn').onclick = openAlbum; $('albumclose').onclick = closeAlbum;

return {closeAlbum};
}
