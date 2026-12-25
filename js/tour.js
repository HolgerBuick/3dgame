// The interactive tour ("How to play"): fingers and dots show each gesture, the step is done when the player does it.
import * as THREE from 'three';
import { SIZE, GRID } from './consts.js';
import { t } from './i18n.js';

const $ = id => document.getElementById(id);

// g: the parts of the game the tour looks at (index.html)
export function initTour(g){
const {camera, root, cubes, slots, V, SOFF, AXDIR, pointers, pickCube, slotCoord, slotDisp, packTogether, clampDist, curMode} = g;

/* ---------- interactive tour: fingers show each gesture, the step is done when the player does it ---------- */
const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const SMALL_SIDE = TOUCH ? 'Hold one finger on a dot until the layer of that side shimmers. Then slide it out.' : 'Hold the mouse button on a dot until the layer of that side shimmers, then drag. Or drag with the right button at once. A right-click puts it back.';      // the small cube has no middle cubes
const TOUR_TOUCH = [
  {ic:'👆', t:'Turn the cube', x:'Drag with one finger.', ev:'rotate', demo:'rotate'},
  {ic:'🔀', t:'Swap two cubes', x:'Tap one cube, then another one.', x2:'Now tap a second cube.', ev:'swap', demo:'swap', not:'rubik'},
  {ic:'🔍', t:'Zoom', x:'Two fingers: pinch open or closed. Twist and move the cube at the same time.', ev:'zoom', demo:'zoom'},
  {ic:'⟳', t:'Roll', x:'Two fingers: twist them around each other.', ev:'roll', demo:'roll'},
  {ic:'✥', t:'Move a side layer', x:'Hold one finger on a dot – the middle cube of a side – until its layer shimmers. Then slide it out.', ev:'side', demo:'side', not:'rubik', small:SMALL_SIDE},
  {ic:'🧲', t:'Join again', x:'Tap the moved part and its neighbour with two fingers at the same time.', ev:'merge', demo:'merge', not:'rubik'},
  {ic:'✥', t:'Move the middle layer', x:'Hold one finger on a dot – the middle cube of an edge – until the layer in between shimmers. Then slide it out. A finger on the seam between two cubes holds both layers.', ev:'middle', demo:'middle', not:'rubik'},
  {ic:'📦', t:'Pack together', x:'Double-tap beside the cube: everything goes back to its place.', ev:'pack', demo:'pack'},
  {ic:'🧊', t:'Turn a layer', x:"Rubik's Cube: drag across the cubes to turn a whole layer. Start beside the cube to turn the view.", ev:'turn', demo:'turnlayer', only:'rubik'},
  {ic:'🌀', t:'Turn a cube', x:'Super Heavy: tap a cube, then drag over it. It turns and clicks into place. The ⟳ button shows what is still turned wrong.', ev:'rotcube', demo:'rotcube', only:'heavy'},
  {ic:'↩', t:'Undo', x:'Undo takes back any step – swaps and moves.', ev:'undo', demo:'undo'},
];
const TOUR_MOUSE = [
  {ic:'🖱️', t:'Turn the cube', x:'Drag with the mouse.', ev:'rotate', demo:'rotate'},
  {ic:'🔀', t:'Swap two cubes', x:'Click one cube, then another one.', x2:'Now click a second cube.', ev:'swap', demo:'swap', not:'rubik'},
  {ic:'✥', t:'Move a side layer', x:'Hold the mouse button on a dot – the middle cube of a side – until its layer shimmers, then drag. Or drag with the right button at once. A right-click puts it back.', ev:'side', demo:'side', not:'rubik', small:SMALL_SIDE},
  {ic:'✥', t:'Move the middle layer', x:'Hold the mouse button on a dot – the middle cube of an edge – until the layer in between shimmers, then drag.', ev:'middle', demo:'middle', not:'rubik'},
  {ic:'🔍', t:'Zoom', x:'Turn the mouse wheel.', ev:'zoom', demo:null},
  {ic:'📦', t:'Pack together', x:'Double-click beside the cube: everything goes back to its place.', ev:'pack', demo:'pack'},
  {ic:'🧊', t:'Turn a layer', x:"Rubik's Cube: drag across the cubes to turn a layer.", ev:'turn', demo:'turnlayer', only:'rubik'},
  {ic:'🌀', t:'Turn a cube', x:'Super Heavy: click a cube, then drag over it.', ev:'rotcube', demo:'rotcube', only:'heavy'},
  {ic:'↩', t:'Undo', x:'Undo takes back any step.', ev:'undo', demo:'undo'},
];
const CHECK_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/></svg>';
const tour = {on:false, steps:TOUCH ? TOUR_TOUCH : TOUR_MOUSE, i:0, acc:0, done:false, t0:0, plan:null};
function tourShow(){
  const el = $('tour'), st = tour.steps[tour.i];
  el.classList.add('show'); el.classList.remove('ok');
  $('tourskip').hidden = false; $('tourend').textContent = t('✕ Close');
  el.querySelector('.ic').textContent = st.ic; el.querySelector('.tt').textContent = t(st.t); el.querySelector('.tx').textContent = t(GRID === 2 && st.small || st.x);
  el.querySelector('.dots').innerHTML = tour.steps.map((_,k) => `<i class="${k<tour.i?'d':k===tour.i?'c':''}"></i>`).join('');
  $('undo').classList.toggle('pulse', st.ev === 'undo');
  tour.acc = 0; tour.done = false; tour.t0 = performance.now(); tour.plan = null;
  tour.settle = ['side','middle','merge','pack'].includes(st.demo) ? (st.demo === 'pack' ? 1.2 : 1) : 0;
  if ((st.ev === 'side' || st.ev === 'middle') && !isWhole()) packTogether();      // a layer can only be learned on the whole cube
}
const isWhole = () => SOFF.every(o => o.lengthSq() < 1e-3);
// what a pulled group of cubes is: a layer on the side, the middle layer, or something else (two layers, a row, a cube)
function layerKind(slots){
  const a = slots.length === GRID*GRID ? [0,1,2].find(k => slots.every(t => slotCoord(t, k) === slotCoord(slots[0], k))) : undefined;
  return a === undefined ? 'other' : GRID === 3 && slotCoord(slots[0], a) === 1 ? 'middle' : 'side';
}
function startTour(){
  tour.steps = (TOUCH ? TOUR_TOUCH : TOUR_MOUSE).filter(st => (!st.only || st.only === curMode()) && st.not !== curMode() && (GRID === 3 || st.ev !== 'middle'));
  tour.on = true; tour.i = 0; tourShow();
}
function endTour(){
  tour.on = false; showSpots([]); $('tour').classList.remove('show'); $('undo').classList.remove('pulse');
  $('f0').style.opacity = $('f1').style.opacity = 0;
  try { localStorage.setItem('cubeswap-tour', '1'); } catch {}
}
function tourNext(){
  tour.i++;
  if (tour.i < tour.steps.length) return tourShow();
  // finished
  const el = $('tour'); el.classList.add('ok'); $('undo').classList.remove('pulse');
  el.querySelector('.ic').innerHTML = CHECK_SVG; el.querySelector('.tt').textContent = t("You're ready");
  el.querySelector('.tx').textContent = t('Bring every piece back to its place. Open ☰ → How to play to see this tour again.');
  el.querySelector('.dots').innerHTML = tour.steps.map(() => '<i class="d"></i>').join('');
  $('tourskip').hidden = true; $('tourend').textContent = t('▶ Play');
  tour.done = true; tour.plan = null; showSpots([]); $('f0').style.opacity = $('f1').style.opacity = 0;
}
function tourEv(name, amount){
  if (!tour.on || tour.done) return;
  const st = tour.steps[tour.i];
  if (name === 'select' && st.x2){ $('tour').querySelector('.tx').textContent = t(st.x2); return; }
  if (name !== st.ev){
    if ((st.ev === 'side' || st.ev === 'middle') && ['side','middle','other'].includes(name)){       // the wrong part: say so and put it back
      $('tour').querySelector('.tx').textContent = t('That was a different part. Hold exactly on a dot.');
      setTimeout(() => { if (tour.on && !tour.done && tour.steps[tour.i] === st && !g.pull && !isWhole()) packTogether(); }, 900);
    }
    return;
  }
  if (name === 'rotate'){ tour.acc += amount; if (tour.acc < 160) return; }
  tour.done = true; $('tour').classList.add('ok'); $('tour').querySelector('.ic').innerHTML = CHECK_SVG;
  $('f0').style.opacity = $('f1').style.opacity = 0;
  setTimeout(() => { if (tour.on && tour.done && tour.steps[tour.i] === st) tourNext(); }, 900);      // not if the tour was closed or started again
}
$('tourbtn').onclick = () => { if (tour.on) endTour(); else startTour(); };
$('tourskip').onclick = () => { if (tour.on && !tour.done) tourNext(); };
$('tourend').onclick = endTour;

// where things are on the screen
function slotScreen(s){
  const v = cubes[g.state[s]].getWorldPosition(new THREE.Vector3()).project(camera);
  return [(v.x+1)/2*innerWidth, (1-v.y)/2*innerHeight];
}
const visibleAt = (s, p) => { const c = pickCube(p[0], p[1]); return !!c && c.userData.slot === s; };
function okScreen(p){                  // not under the HUD, the preview, the tour card or the edges
  const card = $('tour').getBoundingClientRect(), tools = $('tools').getBoundingClientRect();
  if (p[1] < 40 || p[1] > tools.top - 12 || p[0] < 28 || p[0] > innerWidth - 28) return false;
  if (p[0] > card.left - 12 && p[0] < card.right + 12 && p[1] > card.top - 12 && p[1] < card.bottom + 12) return false;
  { const rc = $('pvbox').getBoundingClientRect(); if (p[0] > rc.left - 12 && p[1] < rc.bottom + 12) return false; }
  return true;
}
function visibleSlots(){ const r = []; for (const s of slots.keys()){ const p = slotScreen(s); if (okScreen(p) && visibleAt(s, p)) r.push([s, p]); } return r; }
function cubeCenter(){ const v = root.getWorldPosition(new THREE.Vector3()).project(camera); return [(v.x+1)/2*innerWidth, (1-v.y)/2*innerHeight]; }
function freeArea(){                     // a spot beside the cube where two fingers fit (or null)
  const top = 40, bottom = $('tools').getBoundingClientRect().top - 10;
  const free = p => okScreen(p) && !pickCube(p[0], p[1]);
  let best = null, bd = -Infinity;
  for (let y = top+20; y < bottom-20; y += 20) for (let x = 40; x < innerWidth-40; x += 20) for (const vert of [false, true]){
    const pts = [-85,-45,0,45,85].map(o => vert ? [x, y+o] : [x+o, y]);
    if (!pts.every(free)) continue;
    const c = cubeCenter(), d = -Math.abs(Math.hypot(x-c[0], y-c[1]) - 220) - (vert ? 30 : 0);   // close to the cube, but not on it
    if (d > bd){ bd = d; best = [x, y, vert]; }
  }
  return best;
}
// Where a finger can hold the layer of this step: on each side that faces the player, the middle cube (side layer) or the middle cubes of its
// edges (middle layer); on the small cube every cube of the side. Best first, with the direction on the screen in which the demo pulls it away from the centre.
function tourSpots(kind){
  const r = [], w = [9,3,1], onScreen = v => { const d = v.clone().applyQuaternion(root.quaternion), l = Math.hypot(d.x, d.y); return l > .2 ? [d.x/l, -d.y/l] : [0,-1]; };
  for (let k=0;k<3;k++) for (const out of [1,-1]){
    const face = AXDIR[k].clone().multiplyScalar(out), n = face.clone().applyQuaternion(root.quaternion); if (n.z <= .25) continue;
    const small = GRID === 2 && [...slots.keys()].filter(s => slotCoord(s, k) === (out + 1)/2);
    const edges = small ? small : kind === 'side' ? [null] : [0,1,2].filter(j => j !== k).flatMap(j => [[j,1],[j,-1]]);
    for (const e of edges){
      const s = small ? e : 13 + out*w[k] + (e ? e[1]*w[e[0]] : 0), p = slots[s].clone().multiplyScalar(V.k).add(face.clone().multiplyScalar(SIZE/2));
      root.localToWorld(p); p.project(camera); const q = [(p.x+1)/2*innerWidth, (1-p.y)/2*innerHeight];
      if (!okScreen(q) || !visibleAt(s, q)) continue;
      const away = e && !small ? AXDIR[e[0]].clone().multiplyScalar(e[1]) : face;
      r.push({s, q, d:onScreen(away), score:n.z + (n.y > .3 ? .3 : 0) + (e && !small ? Math.max(0, onScreen(away)[0])*.1 : 0)});
    }
  }
  return r.sort((a, b) => b.score - a.score);
}
function showSpots(list, kind){
  const box = $('spots');
  while (box.children.length < list.length) box.appendChild(document.createElement('i'));
  box.className = kind || '';
  [...box.children].forEach((el, i) => { const p = list[i]; el.hidden = !p; if (p){ el.style.left = p.q[0]+'px'; el.style.top = p.q[1]+'px'; } });
}
function tourPlan(kind){
  const c = cubeCenter();
  if (kind === 'rotate' || kind === 'zoom' || kind === 'roll') return {c};
  if (kind === 'rotcube' || kind === 'turnlayer'){ const vis = visibleSlots().sort((a,b) => Math.hypot(a[1][0]-c[0], a[1][1]-c[1]) - Math.hypot(b[1][0]-c[0], b[1][1]-c[1])); return vis.length ? {a:vis[0][1]} : {c}; }
  if (kind === 'swap'){
    const vis = visibleSlots(); if (vis.length < 2) return {c};
    let best = null, bd = 0;
    for (const a of vis) for (const b of vis){ const d = Math.hypot(a[1][0]-b[1][0], a[1][1]-b[1][1]); if (d > bd && d < 220){ bd = d; best = [a[1], b[1]]; } }
    return best ? {a:best[0], b:best[1]} : {c};
  }
  if (kind === 'side' || kind === 'middle'){ const best = tourSpots(kind)[0]; return best ? {a:best.q, d:best.d} : {c}; }
  if (kind === 'merge'){                 // a moved part and a neighbour it fits to
    let best = null, bd = 1e9;
    const vis = visibleSlots();
    for (const [s, ps] of vis) for (const [t, pt] of vis){
      const man = [0,1,2].reduce((m,ax) => m + Math.abs(slotCoord(s,ax)-slotCoord(t,ax)), 0);
      if (man !== 1 || slotDisp(s).distanceTo(slotDisp(t)) <= 0.05) continue;
      const d = Math.hypot(ps[0]-pt[0], ps[1]-pt[1]); if (d > 40 && d < bd){ bd = d; best = [ps, pt]; }
    }
    return best ? {a:best[0], b:best[1]} : {none:true};
  }
  if (kind === 'pack'){ const f = freeArea(); return f ? {c:[f[0], f[1]], vert:f[2]} : {zoomOut:true}; }
  if (kind === 'undo'){ const r = $('undo').getBoundingClientRect(); return {c:[r.left+r.width/2, r.top+r.height/2]}; }
  return null;
}
function placeFinger(id, p, press){
  const el = $(id);
  if (!p){ el.style.opacity = 0; return; }
  el.style.left = p[0]+'px'; el.style.top = p[1]+'px'; el.style.opacity = 1;
  el.style.transform = `scale(${press ? 0.8 : 1})`; el.style.background = press ? '#ffffffaa' : '#ffffff55';
}
function tourFrame(now){
  if (!tour.on) return;
  { const st = tour.steps[tour.i], teach = !tour.done && st && (st.demo === 'side' || st.demo === 'middle') && !g.pull && !g.busy && !V.intro && !tour.settle && isWhole();
    showSpots(teach ? tourSpots(st.demo) : [], teach ? st.demo : ''); }
  { const tr = $('tools').getBoundingClientRect(); $('tour').style.bottom = (tr.height ? innerHeight - tr.top + 10 : $('bar').offsetHeight + 8) + 'px'; }
  const st = tour.steps[tour.i];
  if (tour.settle && pointers.size > 0) tour.settle = 0;              // the player takes over
  if (tour.settle){                                                  // bring the cube back to a comfortable size for this step
    const target = camera.userMin * tour.settle;
    g.dist += (target - g.dist) * 0.08; root.position.multiplyScalar(0.9);
    if (Math.abs(target - g.dist) < 0.05 && root.position.length() < 0.02){ tour.settle = 0; tour.plan = null; tour.t0 = now; }
  }
  if (tour.done || !st || !st.demo || pointers.size > 0 || g.pull || g.busy || V.intro || tour.settle){ placeFinger('f0'); placeFinger('f1'); return; }
  const P = 2600, cyc = Math.floor((now - tour.t0) / P), u = ((now - tour.t0) % P) / P;
  if (!tour.plan || tour.plan.cyc !== cyc){ tour.plan = tourPlan(st.demo) || {}; tour.plan.cyc = cyc; }   // re-plan every cycle (the view may have changed)
  const pl = tour.plan, ease = v => v<0 ? 0 : v>1 ? 1 : v*v*(3-2*v);
  let f0 = null, f1 = null, pr0 = false, pr1 = false;
  const on = u > .08 && u < .85, m = ease((u-.2)/.5);
  if (pl.zoomOut){ g.dist = clampDist(g.dist*1.03); if (now - (tour.lastZ||0) > 250){ tour.plan = null; tour.lastZ = now; } }
  else if (pl.none){                    // nothing separated (any more): show how to pull a row out first
    $('tour').querySelector('.tx').textContent = t(GRID === 2 ? 'First pull a layer out: hold one finger on a cube, then slide. After that tap the layer and its neighbour with two fingers.' : 'First pull a layer out: hold one finger on the middle cube of a side, then slide. After that tap the layer and its neighbour with two fingers.');
  }
  else switch (st.demo){
    case 'rotate': if (on) { f0 = [pl.c[0]-80 + 160*m, pl.c[1] + 30*Math.sin(m*3)]; pr0 = true; } break;
    case 'swap':
      if (pl.a){ if (u > .1 && u < .32) { f0 = pl.a; pr0 = u > .18 && u < .26; } else if (u > .45 && u < .7) { f0 = pl.b; pr0 = u > .53 && u < .62; } }
      break;
    case 'zoom': if (on){ const r = 30 + 60*m; f0 = [pl.c[0]-r*.8, pl.c[1]+r*.6]; f1 = [pl.c[0]+r*.8, pl.c[1]-r*.6]; pr0 = pr1 = true; } break;
    case 'roll': if (on){ const a = -0.5 + 1.3*m; f0 = [pl.c[0]-65*Math.cos(a), pl.c[1]-65*Math.sin(a)]; f1 = [pl.c[0]+65*Math.cos(a), pl.c[1]+65*Math.sin(a)]; pr0 = pr1 = true; } break;
    case 'side': case 'middle':
      { const p = pl.a || pl.c, d = pl.d || [0,-1], w = 85*ease((u-.45)/.32); if (on){ f0 = [p[0]+d[0]*w, p[1]+d[1]*w]; pr0 = u > .14; } }
      break;
    case 'merge': if (pl.a && u > .2 && u < .55){ f0 = pl.a; f1 = pl.b; pr0 = pr1 = u > .3 && u < .42; } break;
    case 'turnlayer': if (pl.a && u > .15 && u < .65){ f0 = [pl.a[0] + 100*ease((u-.15)/.5), pl.a[1]]; pr0 = true; } break;
    case 'rotcube':
      if (pl.a){ if (u > .08 && u < .3){ f0 = pl.a; pr0 = u > .14 && u < .24; } else if (u >= .34 && u < .74){ f0 = [pl.a[0] + 90*ease((u-.34)/.4), pl.a[1]]; pr0 = true; } }
      break;
    case 'pack': case 'undo':
      if (u > .15 && u < .6){ f0 = pl.c; pr0 = (u > .22 && u < .3) || (st.demo === 'pack' && u > .36 && u < .44); }
      break;
  }
  placeFinger('f0', f0, pr0); placeFinger('f1', f1, pr1);
}

return {tour, startTour, endTour, tourEv, tourFrame, layerKind};
}
