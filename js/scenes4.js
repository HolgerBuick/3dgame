// Connected scenes, fourth part (see scenes.js for the building blocks): marble run, ski mountain, Japanese garden, living cell.
import * as THREE from '../vendor/three.module.min.js';
import { CR } from './consts.js';
import { meshBuilder, octaTpl, rnd, legoMat, beadMat, gemMat } from './motifs.js';
import { X, Y, Z, V, C, hsl, WHITE, BLACK, pick, rot, to, TAU, box, ball, cone, cyl, loft, terrain, tube, scatter, waves, cloud, bird, pineTree, leafTree, fillSky } from './scenes.js';
import { frame, glow, blade } from './scenes2.js';
import { places, person, face } from './scenes3.js';
import { livingParts, ROLL } from './living.js';
import { isoSolid, sweep, clamp, spin } from './mathmotifs2.js';

const smooth = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts); return Array.from({length:n+1}, (_, i) => c.getPoint(i/n)); };
const step = (a, b, x) => { const t = clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };

// ---------- Marble run: two tracks wind down in opposite directions, held by towers of toy blocks, with marbles from tiny to huge ----------
// An open half pipe along points; returns where a marble of radius r lies at t (0..1)
function track(B, pts, R, col){
  const n = pts.length-1, m = 6, side = pts.map((p, i) => pts[Math.min(n,i+1)].clone().sub(pts[Math.max(0,i-1)]).cross(Y).normalize()), up = pts.map((p, i) => side[i].clone().cross(pts[Math.min(n,i+1)].clone().sub(pts[Math.max(0,i-1)])).normalize());
  const at = (i, a, r) => pts[i].clone().addScaledVector(side[i], Math.cos(a)*r).addScaledVector(up[i], Math.sin(a)*r);
  for (let i=0;i<n;i++){ const c = col(i/n); for (let j=0;j<m;j++){ const a = -Math.PI*j/m, b = -Math.PI*(j+1)/m; loft(B, [at(i,a,R),at(i,b,R),at(i,b,R*.82),at(i,a,R*.82)], [at(i+1,a,R),at(i+1,b,R),at(i+1,b,R*.82),at(i+1,a,R*.82)], c); } }
  return (t, r) => { const i = Math.round(t*n); return pts[i].clone().addScaledVector(up[i], r-R*.82); };
}
export function generateMarbles(){
  const B = meshBuilder(), L = livingParts(), h0 = Math.random(), dir = pick([-1,1]), a0 = pick([0,1,2,3])*TAU/4+rnd(-.2,.2), floor = -CR+.12, tone = i => hsl(h0+i*.17, .72, .55), wood = C(.72,.5,.3);
  const glass = () => { const h = Math.random(), a = hsl(h,.85,.55), b = pick([hsl(h+.5,.8,.6), WHITE, hsl(h+.12,.9,.6)]), k = rnd(3,7), s = rnd(0,TAU); return (x,y,z) => Math.sin(Math.atan2(z,x)*2+y*k+s) > .35 ? b : a; };
  const marble = (p, r) => ball(B, p, r, glass(), r > .1 ? 26 : r > .05 ? 16 : 10, r > .1 ? 18 : r > .05 ? 11 : 7, spin());
  for (let i=0;i<9;i++) box(B, -CR+(i+.5)*2*CR/9, -CR+.06, 0, 2*CR/9-.008, .12, 2*CR, wood.clone().offsetHSL(rnd(-.01,.01),0,rnd(-.05,.05)));
  // the outer track follows the walls of the cube, the inner one turns the other way
  const ring = (a, r, y, sq) => { const c = Math.cos(a), s = Math.sin(a), k = r/Math.pow(Math.pow(Math.abs(c),sq)+Math.pow(Math.abs(s),sq),1/sq); return V(c*k, y, s*k); };
  const wind = (turns, r, y0, y1, d, sq, n) => Array.from({length:n+1}, (_, i) => ring(a0+d*i/n*turns*TAU, r, y0+(y1-y0)*i/n, sq));
  const nOut = pick([2,3]), tOut = nOut-rnd(.14,.2), tIn = 3-rnd(.2,.28), outer = wind(tOut, 1.3, 1.42, floor+.24, dir, 3.4, 58*nOut), inner = wind(tIn, .66, 1.2, floor+.2, -dir, 2, 118);
  const A = track(B, outer, .16, t => tone(Math.floor(t*nOut*2)%5)), I = track(B, inner, .115, t => tone(Math.floor(t*7)%5+.5));
  // the marbles roll down, across the board to the foot of the lift, up again and back into the track: one closed way for each track
  const ways = [];
  for (const [fn, n, r, turns, rad, sq, d, out, top, gap] of [[A,58*nOut,.088,tOut,1.3,3.4,dir,1.55,1.42,.42],[I,118,.07,tIn,.66,2,-dir,.87,1.2,.36]]){
    const pts = Array.from({length:n+1}, (_, i) => fn(i/n, r)), full = Math.ceil(turns), aE = a0+d*turns*TAU, aS = a0+d*full*TAU, m = 18; for (let i=1;i<=m;i++){ const t = i/m; pts.push(ring(aE+(aS-aE)*t, rad, floor+r+Math.max(0,pts[n].y-floor-r)*Math.pow(Math.max(0,1-t*2.2),2), sq)); }
    for (const [q, y] of [[.5,floor+r],[1,floor+r],[1,floor+.5],[1,top],[1,top+r+.012],[.5,top+r+.012]]) pts.push(ring(a0, rad+(out-rad)*q, y, sq));
    const way = L.path(pts, 900), cnt = Math.floor(way.length/gap); ways.push(...pts); let u = 0;
    for (let i=0;i<cnt;i++){ u = (i+rnd(-.22,.22))/cnt; const c = glass(), q = spin(); L.add(b => ball(b, V(0,0,0), r, c, 20, 14, q), {path:way, period:way.length/.17, phase:u+1, mode:ROLL, radius:r}); }
    const lift = ring(a0, out, 0, sq), side = V(-Math.sin(a0),0,Math.cos(a0)); for (const k of [-1,1]) tube(B, [lift.clone().addScaledVector(side,k*(r+.012)).setY(floor),lift.clone().addScaledVector(side,k*(r+.012)).setY(top+r)], () => .011, () => C(.75,.78,.82), 8);                     // the lift: two rails
  }
  // the tower in the middle: blocks, a turning wheel with buckets, a bell on top
  let y = floor, i = 0; while (y < 1.25){ const h = rnd(.12,.42), r = rnd(.13,.25); if (Math.random() < .5) cyl(B, 0, y+h/2, 0, r, h, tone(i++), 20); else box(B, 0, y+h/2, 0, r*1.7, h, r*1.7, tone(i++), rot(Y,rnd(0,1.5))); y += h; }
  marble(V(0,y+.16,0), .2);
  const P = {taken:[]}, corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  // corner towers of toy blocks; each carries the outer track
  corners.forEach(([sx,sz], q) => { const x = sx*1.46, z = sz*1.46, top = rnd(.75,1.35); let y = floor, k = q;
    while (y < top){ const h = Math.min(rnd(.12,.5), top-y+.05), w = rnd(.2,.32), c = tone(k++); Math.random() < .3 ? cyl(B, x, y+h/2, z, w*.5, h, c, 18) : box(B, x, y+h/2, z, w, h, w, c, rot(Y,rnd(-.12,.12))); y += h; }
    const kind = (q + (h0*4|0))%4; if (kind === 0) cone(B, x, y+.17, z, .19, .34, tone(k), 20); else if (kind === 1) marble(V(x,y+.15,z), .15);
    else if (kind === 2){ box(B, x, y+.14, z, .03, .28, .03, WHITE); loft(B, [V(x,y+.28,z),V(x,y+.12,z),V(x-sx*.3,y+.2,z)], [V(x,y+.28,z+.015),V(x,y+.12,z+.015),V(x-sx*.3,y+.2,z+.015)], tone(k)); } else { glow(B, () => ball(B, V(x,y+.1,z), [.15,.1,.15], C(1,.8,.3), 18, 12)); }
    for (const p of [outer]) { let last = 9; p.forEach(v => { const d = Math.hypot(v.x-x,v.z-z); if (d < .47 && v.y < top-.05 && Math.abs(v.y-last) > .4){ last = v.y; tube(B, [V(x,v.y-.17,z),V(v.x,v.y-.17,v.z)], () => .03, () => wood, 7); } }); } });
  for (let k=0;k<6;k++){ const p = inner[Math.round((k+.5)/6*118)], a = Math.atan2(p.z,p.x); tube(B, [V(0,p.y-.13,0),V(Math.cos(a)*.66,p.y-.13,Math.sin(a)*.66)], () => .024, () => wood, 7); }
  // pinwheels at the sides, driven by the marbles
  for (let k=0;k<4;k++){ const a = a0+TAU/8+k*TAU/4+rnd(-.15,.15), r = rnd(.17,.28), p = V(Math.cos(a)*1.0, rnd(-.7,1.1), Math.sin(a)*1.0), F = frame(B, p, r, rot(Y,-a+Math.PI/2)); F.cyl(0,0,0,.16,.35,WHITE,14,null,rot(X,Math.PI/2)); for (let j=0;j<8;j++){ const u = j/8*TAU; F.loft([[Math.cos(u)*.1,Math.sin(u)*.1,-.12],[Math.cos(u)*.1,Math.sin(u)*.1,.12],[Math.cos(u+.35)*.3,Math.sin(u+.35)*.3,.12],[Math.cos(u+.35)*.3,Math.sin(u+.35)*.3,-.12]], [[Math.cos(u)*.95,Math.sin(u)*.95,-.12],[Math.cos(u)*.95,Math.sin(u)*.95,.12],[Math.cos(u+.3)*.9,Math.sin(u+.3)*.9,.12],[Math.cos(u+.3)*.9,Math.sin(u+.3)*.9,-.12]], tone(j)); } }
  // on the board: spilled marbles, one of them giant, and a row of dominoes
  const d0 = a0+1; for (let k=0;k<30;k++){ const a = d0+k*.115, r = .98+.05*Math.sin(k*.5), x = Math.cos(a)*r, z = Math.sin(a)*r, lean = Math.max(0,1-k/7)*1.05; box(B, x, floor+.085*Math.cos(lean)+.012, z, .1, .17, .024, tone(k%5), rot(Y,-a).multiply(rot(X,lean))); P.taken.push({p:V(x,floor,z), r:.06}); }
  P.taken.push({p:V(0,floor,0), r:.27}); for (const [sx,sz] of corners) P.taken.push({p:V(sx*1.46,floor,sz*1.46), r:.24});
  const big = [.3,.24,.18,.15]; for (let k=0;k<70;k++){ const r = big[k] || .025+.09*Math.pow(Math.random(),2.2); for (let t=0;t<40;t++){ const p = V(rnd(-1,1)*(CR-r), floor+r, rnd(-1,1)*(CR-r)); if (P.taken.some(o => Math.hypot(o.p.x-p.x,o.p.z-p.z) < (o.r+r)*.96) || [...outer,...inner].some(v => v.distanceTo(p) < r+.17) || ways.some(v => v.distanceTo(p) < r+.11)) continue; P.taken.push({p, r}); marble(p, r); break; } }
  for (const c of B.empty()) for (let k=0;k<3;k++) marble(c.clone().add(V(rnd(-.25,.25),rnd(-.25,.25),rnd(-.25,.25))), rnd(.05,.18));
  return [B.cut(.5), beadMat, L.pack()];
}

// ---------- Ski mountain: snowy peaks with a cable car, skiers and their tracks, a village, and an ice cave inside the mountain ----------
export function generateSki(){
  const B = meshBuilder(), w1 = waves(4,.05,1.5,4), w2 = waves(4,.03,4,9), px = rnd(-.75,-.45)*pick([-1,1]), pz = rnd(-.8,-.5), qx = -px*1.35, qz = rnd(-1.15,-.8), snow = C(.94,.965,1), rock = C(.42,.41,.45), low = -.72;
  const peak = (x,z,cx,cz,h,r) => h*.9*Math.pow(Math.max(0,1-Math.hypot(x-cx,z-cz)/r),1.25), raw = (x,z) => low+Math.max(peak(x,z,px,pz,2.35,2.0), peak(x,z,qx,qz,1.45,1.3))+w1(x,z)*.8+w2(x,z);
  const lx = rnd(.35,.75)*Math.sign(px), lz = 1.02, lake = (x,z) => Math.hypot((x-lx)/.55,(z-lz)/.42) < 1, h = (x,z) => { const k = step(1.7,1,Math.hypot((x-lx)/.55,(z-lz)/.42)); return raw(x,z)*(1-k)+(low+.02)*k; };
  // the mountain is a shell: below it lies the cave
  const N = 38, s = 2*CR/N, under = (x,z) => Math.min(h(x,z)-.16, Math.max(-CR+.3, h(x,z)-.26+w2(z*1.7,x*1.7)*2)), slope = (x,z) => Math.hypot(h(x+.04,z)-h(x-.04,z), h(x,z+.04)-h(x,z-.04))/.08;
  for (let i=0;i<N;i++) for (let k=0;k<N;k++){ const x0 = -CR+i*s, x1 = x0+s, z0 = -CR+k*s, z1 = z0+s, x = x0+s/2, z = z0+s/2, sl = slope(x,z), top = lake(x,z) ? C(.62,.82,.93) : sl > 1.95+w2(x*2,z*2)*9 ? rock.clone().offsetHSL(0,0,rnd(-.05,.06)) : snow.clone().offsetHSL(0,0,rnd(-.015,.01)), ice = hsl(.56,.35,rnd(.4,.5)), q = [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    loft(B, q.map(([a,b]) => V(a,under(a,b),b)), q.map(([a,b]) => V(a,h(a,b),b)), (a,b,c) => b < h(a,c)-.05 ? ice : top); }
  // the cave: ice floor, crystals of very different size, icicles, a dark lake, an underground train
  const fl = waves(4,.03,2,5), fy = (x,z) => -CR+.1+fl(x,z); terrain(B, 16, fy, (x,z) => hsl(.58,.4,.42+fl(x,z)*2+rnd(-.03,.03)), -CR);
  const gap = (x,z) => under(x,z)-fy(x,z), Q = {taken:[]}; let n = 0;
  for (let i=0;i<150 && n<64;i++){ const x = rnd(-1.55,1.55), z = rnd(-1.55,1.55), g = gap(x,z), H = Math.min(g*.85, .12+1.5*Math.pow(Math.random(),3)); if (H < .1 || Q.taken.some(o => Math.hypot(o.x-x,o.z-z) < o.r+H*.1)) continue; n++; Q.taken.push({x,z,r:H*.16}); const hue = pick([.5,.55,.6,.76,.84]);
    for (let j=0;j<(H > .4 ? 5 : 3);j++){ const u = j ? H*rnd(.3,.65) : H, a = rnd(0,TAU), tilt = j ? rnd(.3,.75) : rnd(0,.12), d = V(Math.cos(a)*Math.sin(tilt),Math.cos(tilt),Math.sin(a)*Math.sin(tilt)), c = hsl(hue+rnd(-.03,.03),.7,rnd(.55,.75)), b = V(x,fy(x,z)-.02,z), m = b.clone().addScaledVector(d,u*.75), e = b.clone().addScaledVector(d,u); tube(B, [b,m], () => u*.1, () => c, 6); B.add(octaTpl(), m, to(d), [u*.1,u*.25,u*.1], c); } }
  for (let i=0;i<90;i++){ const x = rnd(-1.6,1.6), z = rnd(-1.6,1.6), g = gap(x,z), H = Math.min(g*.6,.06+.5*Math.pow(Math.random(),2.5)); if (g > .12) cone(B, x, under(x,z)+.02-H/2, z, H*.13+.012, H, hsl(.55,.5,rnd(.72,.88)), 7, rot(X,Math.PI)); }
  const P = places(h, (x,z,r) => !lake(x,z) && slope(x,z) < 1.5), up = p => p.y < .45, base = P.spot(.24, (x,z) => z > .85 && x*px < -.2) || V(-lx,h(-lx,1.2),1.2), sum = V(px,h(px,pz),pz);
  // cable car from the valley to the summit
  box(B, sum.x, sum.y+.06, sum.z, .3, .22, .22, C(.55,.35,.22)); box(B, sum.x, sum.y+.19, sum.z, .36, .05, .28, snow); cyl(B, sum.x, sum.y+.36, sum.z, .012, .34, C(.5,.5,.55), 6); ball(B, V(sum.x,sum.y+.54,sum.z), .025, C(1,.2,.15));
  box(B, base.x, base.y+.13, base.z, .36, .28, .28, C(.6,.38,.24)); box(B, base.x, base.y+.3, base.z, .42, .07, .34, snow);
  { const a = sum.clone().add(V(0,.26,0)), b = base.clone().add(V(0,.38,0)), at = t => { const p = b.clone().lerp(a,t); p.y = Math.max(p.y-Math.sin(t*Math.PI)*.1, h(p.x,p.z)+.3); return p; }, side = a.clone().sub(b).setY(0).normalize().cross(Y), al = Math.atan2(side.x,side.z);
    for (const k of [-1,1]) tube(B, Array.from({length:25},(_,i) => at(i/24).addScaledVector(side,k*.07)), () => .008, () => C(.15,.15,.2), 5);
    for (const t of [.25,.5,.75]){ const p = at(t), g = h(p.x,p.z); cyl(B, p.x, (p.y+g)/2-.02, p.z, .022, p.y-g+.04, C(.5,.53,.6), 8, [1.5,.8]); box(B, p.x, p.y, p.z, .03, .025, .2, C(.5,.53,.6), rot(Y,al)); }
    [.1,.33,.42,.6,.84,.93].forEach((t,i) => { const F = frame(B, at(t).addScaledVector(side,i%2 ? .07 : -.07), [.16,.1,.2,.12,.16,.1][i], rot(Y,al)), c = hsl(pick([0,.08,.13,.58]),.8,.5); F.tube([[0,0,0],[0,-.5,0]],.04,BLACK,5); F.box(0,-.95,0,.8,.9,1.1,c); F.box(0,-.8,0,.84,.4,.95,C(.65,.85,.95)); F.box(0,-.48,0,.9,.08,1.2,WHITE); }); }
  // pistes: skiers leave wavy tracks, some race between gates
  for (let j=0;j<8;j++){ let x = px+rnd(-.12,.12), z = pz+rnd(-.05,.12), a = rnd(.1,3.0), pts = []; const f = rnd(5,9), am = rnd(.25,.6); for (let i=0;i<70;i++){ const u = a+Math.sin(i/70*TAU*f/2)*am; x += Math.cos(u)*.036; z += Math.sin(u)*.036; if (Math.max(Math.abs(x),Math.abs(z)) > CR-.05 || lake(x,z) || h(x,z) < low+.1) break; pts.push(V(x,h(x,z)+.006,z)); } if (pts.length < 14) continue;
    for (const k of [-1,1]) tube(B, pts.map((p,i) => { const q = pts[Math.min(i+1,pts.length-1)], r = pts[Math.max(i-1,0)], d = q.clone().sub(r).setY(0).normalize(); const w = p.clone().add(V(-d.z*k*.014,0,d.x*k*.014)); w.y = h(w.x,w.z)+.004; return w; }), () => .006, () => C(.6,.72,.88), 4);
    for (const end of [pts.length-1, Math.floor(pts.length*rnd(.35,.7))]){ const e = pts[end], b = pts[end-3], d = e.clone().sub(b), F = frame(B, e, rnd(.15,.26), rot(Y,-Math.atan2(d.z,d.x)).multiply(rot(Z,Math.atan2(d.y,Math.hypot(d.x,d.z))))), c = hsl(Math.random(),.8,.5), c2 = hsl(Math.random(),.7,.45);
      for (const k of [-1,1]){ F.box(.05,.02,k*.09,1.1,.03,.07,c2); F.tube([[0,.04,k*.09],[.14,.28,k*.08],[-.04,.45,k*.06]],.055,BLACK,6); F.tube([[.1,.72,k*.12],[.24,.55,k*.2],[.36,.58,k*.2]],.04,c,6); F.tube([[.36,.6,k*.2],[-.25,.12,k*.26]],.014,C(.3,.3,.35),4); } F.tube([[-.04,.45,0],[.12,.76,0]],.12,c,9); F.ball(.17,.93,0,.1,C(.95,.75,.6),9,7); F.ball(.15,.97,0,[.115,.1,.115],c2,9,7); F.ball(.25,.94,0,[.04,.035,.085],BLACK,6,4); }
    if (j < 4) for (let i=8;i<pts.length-4;i+=9){ const p = pts[i], c = i%2 ? C(.9,.12,.12) : C(.1,.35,.9), k = i%2 ? .07 : -.07; for (const o of [0,.05]) tube(B, [V(p.x+k+o,p.y-.02,p.z),V(p.x+k+o,p.y+.13,p.z)], () => .006, () => c, 5); box(B, p.x+k+.025, p.y+.1, p.z, .05, .05, .008, c); } }
  // village by the lake
  for (const s of [.34,.28,.24,.2,.17,.14,.12]){ const p = P.spot(s*.8, (x,z) => h(x,z) < -.25 && z > .1); if (!p) continue; const F = frame(B,p,s,face(rnd(0,TAU))), c = C(rnd(.45,.62),rnd(.27,.36),.17); F.box(0,.28,0,1.2,.75,.95,c); F.box(0,.14,0,1.24,.4,1,C(.88,.84,.77)); for (const k of [-1,1]) F.loft([[-.75,.58,k*.68],[.75,.58,k*.68],[.75,1.12,0],[-.75,1.12,0]], [[-.75,.72,k*.68],[.75,.72,k*.68],[.75,1.28,0],[-.75,1.28,0]], snow); F.loft([[-.6,.6,-.5],[-.6,.6,.5],[-.6,1.14,0]],[[.6,.6,-.5],[.6,.6,.5],[.6,1.14,0]],c); F.box(.35,1.15,.2,.16,.4,.16,rock); for (let k=0;k<3;k++) F.ball(.35+k*.1,1.5+k*.24,.2,.11+k*.05,C(.85,.87,.92),8,6);
    glow(B, () => { for (const z of [-.51,.51]) for (const x of [-.35,.35]) F.box(x,.42,z,.2,.22,.03,C(1,.82,.4)); F.box(.61,.45,.2,.03,.22,.2,C(1,.82,.4)); }); F.box(.62,.2,-.12,.04,.42,.24,C(.3,.17,.1)); }
  for (let i=0;i<46;i++){ const H = .14+.62*Math.pow(Math.random(),1.8), p = P.spot(H*.2, (x,z) => h(x,z) < .5); if (p) pineTree(B, p.x, p.y-.02, p.z, H, hsl(rnd(.36,.42),.45,rnd(.2,.3)), C(.35,.24,.16), Math.random() < .7); }
  for (const s of [.3,.18,.12]){ const p = P.spot(s*.4, (x,z) => h(x,z) < -.2); if (!p) continue; const F = frame(B,p,s,face(rnd(-2.4,-.7))); F.ball(0,.25,0,.32,snow,14,10); F.ball(0,.68,0,.22,snow,12,9); F.ball(0,1,0,.15,snow,12,9); F.cyl(0,1.13,0,.19,.03,BLACK); F.cyl(0,1.24,0,.12,.22,BLACK); F.cyl(.2,1,0,.035,.2,C(1,.5,.1),7,[1,0],rot(Z,-Math.PI/2)); for (const k of [-1,1]){ F.ball(.13,1.05,k*.06,.022,BLACK); F.tube([[0,.72,k*.18],[.05,.9,k*.45]],.02,C(.35,.22,.12),5); } F.cyl(0,.86,0,.17,.07,C(.85,.12,.12)); }
  for (let i=0;i<6;i++){ const a = rnd(0,TAU), r = Math.sqrt(Math.random())*.75, p = V(lx+Math.cos(a)*r*.55, low+.05, lz+Math.sin(a)*r*.42); if (Math.abs(p.x) < 1.6) person(frame(B,p,rnd(.12,.2),face(rnd(0,TAU))), hsl(Math.random(),.75,.5), C(.95,.75,.6)); }                                              // skaters
  const sx = -Math.sign(px)*rnd(.9,1.2); glow(B, () => ball(B, V(sx,1.15,rnd(-1.1,-.5)), .27, C(1,.83,.35), 22, 16));
  for (let i=0;i<4;i++) cloud(B, V(rnd(-1.3,1.3),rnd(.7,1.4),rnd(-.1,1.3)), rnd(.1,.26));
  { const F = frame(B, V(rnd(-.7,.7),rnd(.75,1.05),rnd(.45,.9)), .5, rot(Y,rnd(0,TAU))), cs = [hsl(0,.8,.55),hsl(.13,.9,.55),hsl(.58,.8,.5)]; for (let i=0;i<8;i++){ const u = -1+i/4, v = u+.25, y = q => .35*(1-q*q); F.loft([[-.18,y(u),u],[.18,y(u),u],[.18,y(u)+.05,u],[-.18,y(u)+.05,u]],[[-.18,y(v),v],[.18,y(v),v],[.18,y(v)+.05,v],[-.18,y(v)+.05,v]],cs[i%3]); for (const x of [-.15,.15]) F.tube([[x,y(u),u],[0,-.62,0]],.006,WHITE,4); } person(frame(B,F.f(0,-1.05,0),.27,F.q), cs[0], C(.95,.75,.6)); }        // paraglider
  for (let i=0;i<150;i++){ const p = V(rnd(-1.6,1.6),rnd(-.6,1.6),rnd(-1.6,1.6)); if (p.y > h(p.x,p.z)+.06) ball(B, p, rnd(.007,.02), WHITE, 5, 4); }
  fillSky(B); return [B.cut(.45), legoMat];
}

// ---------- Japanese garden: pagoda, red bridge over a koi stream, cherry trees in blossom, torii, bamboo, a snowy volcano far away ----------
export function generateJapan(){
  const B = meshBuilder(), w = waves(4,.035,1.5,4), pa = rnd(0,TAU), side = pick([-1,1]), cx = x => .42+.2*Math.sin(x*1.6+pa), deep = -1.12, bank = (x,z) => step(.2,.42,Math.abs(z-cx(x))), g0 = (x,z) => -.92+w(x,z);
  const fx = side*.72, fz = -1.0, fuji = (x,z) => { const r = Math.hypot(x-fx,(z-fz)*1.1); return r < 1.25 ? 1.75*Math.pow(1-r/1.25,1.55) : 0; }, ground = (x,z) => { const b = bank(x,z), g = g0(x,z)+Math.min(fuji(x,z),1.42); return -1.42+(g+1.42)*b; }, water = (x,z) => Math.abs(z-cx(x)) < .31;
  const bx = -side*.3, px = -side*.98, pz = -.78, red = C(.82,.15,.1), wood = C(.36,.21,.13), roof = C(.2,.27,.32), stone = C(.6,.61,.6);
  terrain(B, 42, ground, (x,z,y) => { const b = bank(x,z), f = fuji(x,z); if (b < .5) return hsl(.11,.3,.5+rnd(-.05,.05)); if (f > .95+w(x*4,z*4)*3) return C(.95,.97,1); if (f > .3) return hsl(.62,.22,.36+f*.12+rnd(-.02,.02)); if (Math.abs(x-bx-w(z,1)*3) < .1 && z > -1.1) return C(.78,.72,.6).offsetHSL(0,0,rnd(-.05,.05)); return hsl(.26+rnd(-.02,.02),.5,.4+rnd(-.04,.04)); }, -1.34);
  { const e = waves(4,.03,2,5); terrain(B, 22, (x,z) => -1.33, () => C(.5,.36,.24), -1.5+0, C(.42,.29,.2)); terrain(B, 22, (x,z) => -1.49+e(x,z)*.2, () => C(.62,.5,.36), -CR, C(.5,.48,.46)); }
  // water as a clear sheet with fish below and leaves on it: rippled surface strips
  for (let i=0;i<46;i++){ const x = -CR+(i+.5)*2*CR/46; for (const k of [-.24,-.12,0,.12,.24]) if (Math.random() < .55) box(B, x, deep+.004*(i%3), cx(x)+k+rnd(-.03,.03), .075, .008, .03, hsl(.54,.6,rnd(.55,.78)), rot(Y,-.3*Math.cos(x*1.6+pa))); }
  const P = places(ground, (x,z,r) => !water(x,z) && Math.abs(z-cx(x)) > .36+r*.5 && fuji(x,z) < .3 && !(Math.abs(x-bx-w(z,1)*3) < .1+r && z > -1.1), [{x:px,z:pz,r:.55}]);
  const koi = (p, s, a) => { const F = frame(B,p,s,face(a)), k = rnd(0,9), c1 = pick([WHITE,C(1,.55,.15)]), c2 = pick([C(.92,.22,.08),BLACK,C(1,.45,.05)]), col = (x,y,z) => Math.sin(x*4+k)+Math.sin(z*5+k*2)*.6 > .35 ? c2 : c1; F.ball(0,0,0,[.5,.17,.17],col,18,12); F.loft([[-.4,-.02,0],[-.4,.06,0],[-.82,.26,.12],[-.7,.02,.05]].map(v => [v[0],v[1]-.04,v[2]-.01]),[[-.4,-.02,0],[-.4,.06,0],[-.82,.26,.12],[-.7,.02,.05]].map(v => [v[0],v[1]-.04,v[2]+.01]),c2); F.loft([[.15,.15,-.01],[-.2,.13,-.01],[-.12,.3,-.01]],[[.15,.15,.01],[-.2,.13,.01],[-.12,.3,.01]],c1); for (const q of [-1,1]){ F.loft([[.2,-.06,q*.14],[.02,-.06,q*.14],[-.08,-.1,q*.38]],[[.2,-.08,q*.14],[.02,-.08,q*.14],[-.08,-.12,q*.38]],c1); F.ball(.4,.05,q*.1,.025,BLACK); } };
  for (const s of [.52,.42,.34,.3,.24,.2,.17,.14,.12,.1]){ const x = rnd(-1.5,1.5); koi(V(x,deep-.13+rnd(-.05,.05),cx(x)+rnd(-.12,.12)), s, rnd(-.5,.5)+pick([0,Math.PI])); }
  for (let i=0;i<16;i++){ const x = rnd(-1.55,1.55), z = cx(x)+rnd(-.25,.25), r = rnd(.03,.09); if (Math.abs(x-bx) < .2) continue; cyl(B, x, deep+.02, z, r, .012, hsl(.32,.5,rnd(.35,.45)), 14); if (r > .06) for (let j=0;j<7;j++) blade(B, V(x,deep+.025,z), j*.9, .07, .022, 1.3, .5, hsl(.93,.7,.8), 2); }
  // the pagoda: five storeys with swinging roofs, lit windows
  { const n = 5; let y = g0(px,pz); box(B, px, y+.03, pz, .95, .16, .95, stone); y += .1;
    for (let l=0;l<n;l++){ const k = 1-l*.13, W = .5*k, H = .3*k; box(B, px, y+H/2, pz, W, H, W, C(.93,.89,.8)); for (const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]) box(B, px+a*W*.5, y+H/2, pz+b*W*.5, .045*k, H, .045*k, red);
      glow(B, () => { for (const q of [0,1]) for (const s of [-1,1]) box(B, px+(q ? s*W*.5 : 0), y+H*.5, pz+(q ? 0 : s*W*.5), q ? .02 : W*.45, H*.5, q ? W*.45 : .02, C(1,.8,.42)); }); box(B, px, y+H*.08, pz, W*1.25, .025, W*1.25, red);
      const R = W*.98, yy = y+H, m = 6, lift = (u,v) => .09*k*Math.pow(Math.abs(u),4)*v; for (let q=0;q<4;q++){ const Q = rot(Y,q*Math.PI/2), f = (u,v,d) => { const r = R*(.28+.72*v); return V(u*r, yy+.17*k*Math.pow(1-v,1.6)+lift(u,v)+d, r).applyQuaternion(Q).add(V(px,0,pz)); }; for (let i=0;i<m;i++) for (let j=0;j<3;j++){ const u0 = -1+2*i/m, u1 = u0+2/m, v0 = j/3, v1 = v0+1/3; loft(B, [f(u0,v0,0),f(u1,v0,0),f(u1,v1,0),f(u0,v1,0)], [f(u0,v0,.03),f(u1,v0,.03),f(u1,v1,.03),f(u0,v1,.03)], j === 2 ? roof.clone().offsetHSL(0,0,.08) : roof); } const e = f(1,1,-.03); ball(B, e, [.016,.028,.016], C(.95,.75,.3), 7, 5); }
      y += H+.13*k; }
    cyl(B, px, y+.17, pz, .015, .42, C(.95,.75,.3), 8); for (let i=0;i<5;i++) cyl(B, px, y+.1+i*.05, pz, .05-i*.006, .015, C(.95,.75,.3), 14); ball(B, V(px,y+.4,pz), .03, C(.95,.75,.3)); }
  // arched bridge
  { const zc = cx(bx), Lh = .56, f = t => V(bx, g0(bx,zc)+.02+.27*Math.sin(Math.PI*t), zc-Lh+2*Lh*t); for (let i=0;i<18;i++){ const a = f(i/18), b = f((i+1)/18); loft(B, [V(bx-.14,a.y,a.z),V(bx+.14,a.y,a.z),V(bx+.14,a.y+.035,a.z),V(bx-.14,a.y+.035,a.z)], [V(bx-.14,b.y,b.z-.006),V(bx+.14,b.y,b.z-.006),V(bx+.14,b.y+.035,b.z-.006),V(bx-.14,b.y+.035,b.z-.006)], i%2 ? C(.62,.38,.22) : C(.7,.44,.26)); } for (const k of [-1,1]){ for (const y of [.1,.18]) tube(B, Array.from({length:15},(_,i) => f(i/14).add(V(k*.14,y,0))), () => .016, () => red, 7); for (let i=0;i<=6;i++){ const p = f(i/6).add(V(k*.14,.1,0)); box(B, p.x, p.y, p.z, .035, .23, .035, red); ball(B, p.clone().add(V(0,.13,0)), .024, C(.95,.75,.3), 8, 6); } }
    person(frame(B, f(.42).add(V(0,.04,0)), .3, face(-1.2)), C(.35,.25,.6), C(.95,.8,.68), F => { F.cyl(0,.93,0,.26,.13,C(.85,.72,.45),16,[1,0]); }); const F = frame(B, f(.66).add(V(.02,.04,0)), .27, face(1.7)); person(F, C(.88,.35,.5), C(.96,.82,.7), F => F.ball(-.03,.86,0,[.12,.1,.12],BLACK,9,6)); F.tube([[.12,.36,.14],[.12,1.18,.14]],.012,wood,4); F.fan(.12,1.04,.14,.42,.17,12,[red,WHITE]); }
  // torii gates over the path, the first one big
  [[1.32,.62],[1.05,.36],[-.35,.4],[-.62,.3]].forEach(([z,s]) => { const x = bx+w(z,1)*3; if (water(x,z)) return; const F = frame(B, V(x,g0(x,z),z), s); for (const k of [-1,1]){ F.cyl(k*.42,.5,0,.05,1.05,red,14,[1.15,.9]); F.cyl(k*.42,.04,0,.08,.1,BLACK,14); } F.box(0,.78,0,1.1,.07,.06,red); F.box(0,.9,0,.08,.17,.05,red); for (let i=0;i<8;i++){ const u = -.68+i*.17, v = u+.17, y = q => 1+.16*q*q; F.loft([[u,y(u),-.06],[u,y(u),.06],[u,y(u)+.08,.06],[u,y(u)+.08,-.06]],[[v,y(v),-.06],[v,y(v),.06],[v,y(v)+.08,.06],[v,y(v)+.08,-.06]],red); F.loft([[u,y(u)+.08,-.085],[u,y(u)+.08,.085],[u,y(u)+.12,.085],[u,y(u)+.12,-.085]],[[v,y(v)+.08,-.085],[v,y(v)+.08,.085],[v,y(v)+.12,.085],[v,y(v)+.12,-.085]],BLACK); } });
  // cherry trees: crooked trunks, clouds of blossom, petals in the wind
  const cherry = (p, H) => { const h = rnd(.9,.96), a = rnd(0,TAU), lean = rnd(.1,.22)*H, top = V(p.x+Math.cos(a)*lean,p.y+H*.5,p.z+Math.sin(a)*lean); tube(B, smooth([p.clone().setY(p.y-.03),V(p.x-Math.cos(a)*lean*.3,p.y+H*.22,p.z-Math.sin(a)*lean*.3),top],7), t => H*(.055-.025*t), () => C(.3,.2,.18), 9);
    const m = H > .7 ? 8 : H > .4 ? 6 : 4; for (let i=0;i<m;i++){ const b = i*2.4+a, r = H*rnd(.2,.42), q = V(top.x+Math.cos(b)*r,top.y+H*rnd(.05,.36),top.z+Math.sin(b)*r); tube(B, smooth([top,top.clone().lerp(q,.5).add(V(0,H*.05,0)),q],4), t => H*(.024-.014*t), () => C(.3,.2,.18), 6);
      const cnt = H > .7 ? 26 : H > .4 ? 16 : 9; for (let j=0;j<cnt;j++){ const u = rnd(0,TAU), v = rnd(-1,1), R = H*.17*Math.pow(rnd(.2,1),.5), s = Math.sqrt(1-v*v); ball(B, V(q.x+Math.cos(u)*s*R,q.y+v*R*.7,q.z+Math.sin(u)*s*R), H*rnd(.03,.075), hsl(h+rnd(-.015,.015),rnd(.6,.85),rnd(.74,.9)), 8, 6); } }
    for (let i=0;i<H*30;i++){ const u = rnd(0,TAU), r = H*rnd(.1,.6), x = p.x+Math.cos(u)*r, z = p.z+Math.sin(u)*r; if (Math.abs(x) < CR && Math.abs(z) < CR) ball(B, V(x,(water(x,z) ? deep : ground(x,z))+.012,z), [.016,.005,.012], hsl(h,.7,.84), 5, 4); } };
  for (const H of [1.45,1.1,.8,.62,.5,.4,.3,.24]){ const p = P.spot(H*.2); if (p) cherry(p,H); }
  { let n = 0; const c0 = P.spot(.3); if (c0) for (let i=0;i<60 && n<26;i++){ const x = c0.x+rnd(-.34,.34), z = c0.z+rnd(-.34,.34); if (Math.abs(x) > 1.6 || Math.abs(z) > 1.6 || water(x,z)) continue; n++; const H = rnd(.5,1.75), y = ground(x,z), lx = rnd(-.05,.05), lz = rnd(-.05,.05), c = hsl(rnd(.24,.3),.5,rnd(.38,.5)), k = Math.ceil(H/.14); for (let j=0;j<k;j++){ const a = j/k, b = (j+1)/k, at = t => V(x+lx*t*t*2,y+H*t,z+lz*t*t*2); tube(B, [at(a),at(b)], () => .014, () => c, 6); ball(B, at(b), [.018,.006,.018], c.clone().offsetHSL(0,0,.12), 7, 4); if (a > .4) for (let q=0;q<2;q++) blade(B, at(b), rnd(0,TAU), rnd(.1,.18), .014, .5, .9, hsl(.28,.55,rnd(.35,.48)), 2); } } }
  for (const s of [.34,.24,.2,.16,.13]){ const p = P.spot(s*.4); if (!p) continue; const F = frame(B,p,s); F.cyl(0,.05,0,.26,.12,stone,6); F.cyl(0,.35,0,.09,.52,stone,10); F.cyl(0,.65,0,.24,.09,stone,6); glow(B, () => F.cyl(0,.8,0,.15,.22,C(1,.8,.4),6)); F.cyl(0,1,0,.36,.2,stone,6,[1,.25]); F.ball(0,1.15,0,.07,stone); }                    // stone lanterns
  for (let i=0;i<34;i++){ const r = .035+.16*Math.pow(Math.random(),2.5), p = P.spot(r); if (p) Math.random() < .5 ? ball(B, p.add(V(0,r*.2,0)), [r*1.2,r*.75,r], stone.clone().offsetHSL(0,0,rnd(-.15,.08)), 9, 6) : ball(B, p.add(V(0,r*.35,0)), [r,r*.8,r], pick([hsl(.3,.45,.3),hsl(.02,.7,.42),hsl(.08,.8,.5)]), 11, 8); }
  // carp streamers, cranes, the red sun, drifting petals
  { const p = P.spot(.08) || V(1.2,g0(1.2,1.2),1.2), H = rnd(1.6,2), a = Math.atan2(-p.z,-p.x)+rnd(-.4,.4); tube(B, [p,V(p.x,p.y+H,p.z)], () => .016, () => WHITE, 7); ball(B, V(p.x,p.y+H,p.z), .04, C(.95,.75,.3)); [[.5,.05,BLACK],[.38,.27,red],[.27,.44,C(.15,.4,.8)],[.18,.57,C(.95,.5,.1)]].forEach(([L,d,c],i) => { const pts = Array.from({length:12},(_,k) => { const u = k/11; return V(p.x+Math.cos(a)*L*1.4*u,p.y+H-d-.06+Math.sin(u*5+i)*.05*u,p.z+Math.sin(a)*L*1.4*u); }); sweep(B, pts, t => L*(.13-.06*t), (p2,t) => c, 12); }); }
  for (let i=0;i<7;i++) bird(B, V(rnd(-1.4,1.4),rnd(.35,1.45),rnd(-.3,1.4)), rnd(.1,.4), rnd(0,TAU), WHITE);
  glow(B, () => ball(B, V(-side*rnd(.1,.35),1.18,-1.2), .3, C(.95,.25,.15), 24, 16));
  for (let i=0;i<4;i++) cloud(B, V(rnd(-1.3,1.3),rnd(.5,1.4),rnd(0,1.3)), rnd(.1,.24), C(1,.93,.93)); for (let i=0;i<110;i++) ball(B, V(rnd(-1.6,1.6),rnd(-.7,1.5),rnd(-1.6,1.6)), [.017,.006,.012], hsl(.94,.7,.83), 5, 4, spin());
  fillSky(B, C(1,.94,.94)); return [B.cut(.45), legoMat];
}

// ---------- A living cell, cut open: nucleus, folded membranes, power stations, vesicles; outside bacteria, viruses, blood cells ----------
export function generateCell(){
  const B = meshBuilder(), h0 = pick([.52,.45,.6,.3]), w = Array.from({length:4}, () => [rnd(1.2,2.4),rnd(1.2,2.4),rnd(1.2,2.4),rnd(0,TAU)]), wob = (x,y,z) => w.reduce((s,[a,b,c,p]) => s+Math.sin(a*x+b*y+c*z+p), 0)*.028;
  const open = V(.62,.5,.62).normalize(), n0 = open.clone().multiplyScalar(-.28).add(V(rnd(-.1,.1),rnd(-.1,.1),rnd(-.1,.1))), rn = .56, cutP = (x,y,z) => .42-(x*open.x+y*open.y+z*open.z);       // > 0: this side of the cut stays
  isoSolid(B, (x,y,z) => { const r = Math.hypot(x,y,z)+wob(x,y,z); return Math.min(.055-Math.abs(r-1.52), cutP(x,y,z)+.12); }, (x,y,z) => { const r = Math.hypot(x,y,z)+wob(x,y,z); return hsl(h0+.03*Math.sin(x*4+z*3), .6, r < 1.52 ? .72 : .5); }, 15);
  { const a = open.clone().cross(Y).normalize(), b = open.clone().cross(a); sweep(B, Array.from({length:97}, (_,i) => { const t = i/96*TAU, d = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)); let r = 1.42; for (let k=0;k<4;k++){ const p = d.clone().multiplyScalar(r).addScaledVector(open,.535); r = Math.sqrt(Math.max(.1,(1.52-wob(p.x,p.y,p.z))**2-.535**2)); } return d.multiplyScalar(r).addScaledVector(open,.535); }), () => .066, () => hsl(h0,.6,.6), 12, true); }      // smooth rim
  // nucleus with its folded membranes (every layer has gaps)
  const hn = h0+.35, d0 = (x,y,z) => Math.hypot(x-n0.x,y-n0.y,z-n0.z)+wob(x*2,y*2,z*2)*.6;
  isoSolid(B, (x,y,z) => Math.min(.045-Math.abs(d0(x,y,z)-rn), .3-((x-n0.x)*open.x+(y-n0.y)*open.y+(z-n0.z)*open.z)), (x,y,z) => hsl(hn,.6,d0(x,y,z) < rn ? .7 : .52), 13);
  isoSolid(B, (x,y,z) => { const d = d0(x,y,z), L = (d-rn-.1)/.105, g = Math.sin(x*5+w[0][3]+Math.floor(L)*2)+Math.sin(y*5+w[1][3])+Math.sin(z*5+w[2][3]+Math.floor(L)); return Math.min(.026-Math.abs(L-Math.round(L))*.105, d-rn-.08, .34-(d-rn-.08), (g+.75)*.06, cutP(x,y,z)-.22); }, (x,y,z) => hsl(h0+.52,.65,.55+.08*Math.sin(d0(x,y,z)*40)), 20);
  ball(B, n0.clone().addScaledVector(open,-.05), .2, hsl(hn+.06,.7,.42), 22, 16);
  // DNA: two strands with coloured rungs, winding out of the nucleus
  { const p = smooth([n0.clone().add(V(-.3,-.2,.2)),n0.clone().add(V(.05,.32,.1)),n0.clone().add(V(.28,-.05,.3)),n0.clone().add(V(.45,.45,.35)),V(.75,.85,.55),V(.95,1.35,.9)],90), T = i => p[Math.min(90,i+1)].clone().sub(p[Math.max(0,i-1)]).normalize(), at = (i,k) => { const t = T(i), a = t.clone().cross(Y).normalize(), b = t.clone().cross(a); return p[i].clone().addScaledVector(a,Math.cos(i*.42+k*Math.PI)*.075).addScaledVector(b,Math.sin(i*.42+k*Math.PI)*.075); };
    for (const k of [0,1]) sweep(B, p.map((_,i) => at(i,k)), () => .02, () => k ? hsl(.13,.9,.58) : hsl(.93,.8,.58), 8); for (let i=1;i<90;i+=2){ const a = at(i,0), b = at(i,1), m = a.clone().lerp(b,.5), c = pick([0,1]); tube(B, [a,m], () => .011, () => c ? hsl(.38,.7,.55) : hsl(.58,.8,.6), 5); tube(B, [m,b], () => .011, () => c ? hsl(.02,.8,.6) : hsl(.8,.6,.65), 5); } }
  const taken = [{p:n0, r:rn+.4}], inside = r => { for (let t=0;t<30;t++){ const p = V(rnd(-1.4,1.4),rnd(-1.4,1.4),rnd(-1.4,1.4)); if (p.length() < 1.4-r && p.dot(open) < .55) return p; } return null; };
  // mitochondria: cut open lengthwise, folds inside
  for (const {p, r} of scatter(9,.36,.11,inside,taken,300)){ taken.push({p,r:r*.85}); const q = spin(), F = frame(B,p,r,q), c = hsl(rnd(.0,.07),.75,.52), c2 = hsl(.1,.85,.65), m = 20, S = 12, ring = (u,k) => { const R = .46*Math.pow(Math.max(0,1-Math.pow(Math.abs(u),3.2)),.5)*k; return j => { const a = Math.PI+Math.PI*j/S; return [u*k,Math.sin(a)*R,Math.cos(a)*R]; }; };
    for (let i=0;i<m;i++){ const u = -1+2*i/m, v = u+2/m, a = ring(u,1), b = ring(v,1), a2 = ring(u,.86), b2 = ring(v,.86); for (let j=0;j<S;j++) F.loft([a(j),a(j+1),a2(j+1),a2(j)],[b(j),b(j+1),b2(j+1),b2(j)],c); }
    for (let i=0;i<9;i++){ const u = -.72+i*.18, R = .4*Math.pow(1-Math.pow(Math.abs(u),3.2),.5), s = i%2 ? 1 : -1; F.loft([[u-.03,0,s*R],[u+.03,0,s*R],[u+.03,0,-s*R*.45],[u-.03,0,-s*R*.45]],[[u-.03,-R*.85,s*R*.45],[u+.03,-R*.85,s*R*.45],[u+.03,-R*.85,-s*R*.4],[u-.03,-R*.85,-s*R*.4]],c2); } }
  // Golgi stack: curved discs that let go of small bubbles
  { const p = inside(.4) || V(.5,-.7,.5), F = frame(B, p.lengthSq() > .5 ? p : V(.6,-.8,.4), .42, spin()), c = h0+.75; for (let l=0;l<6;l++){ const R = .95-Math.abs(l-2.5)*.11, S = 20; for (let i=0;i<S;i++) for (let k=0;k<3;k++){ const f = (a,r) => [Math.cos(a)*r*R,l*.13+.42*r*r,Math.sin(a)*r*R*.62], a = i/S*TAU, b = (i+1)/S*TAU, r0 = k/3, r1 = (k+1)/3, q = [f(a,r0),f(b,r0),f(b,r1),f(a,r1)]; F.loft(q, q.map(v => [v[0],v[1]+.06,v[2]]), hsl(c+l*.012,.65,.5+l*.035)); } } for (let i=0;i<16;i++){ const a = rnd(0,TAU), r = rnd(.9,1.25); F.ball(Math.cos(a)*r,rnd(.2,1.2),Math.sin(a)*r*.7,rnd(.05,.13),hsl(c,.7,.62),12,9); } taken.push({p:F.f(0,.4,0), r:.4}); }
  // bubbles of very different size, some with grains inside; ribosomes; threads of the skeleton
  for (const {p, r} of scatter(60,.24,.035,inside,taken,60)){ taken.push({p,r}); const c = hsl(pick([h0+.15,h0+.6,.12,.33,.9]),.65,rnd(.5,.65)); ball(B, p, r, c, 18, 13); if (r > .1) for (let i=0;i<14;i++){ const d = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(); ball(B, p.clone().addScaledVector(d,r*.96), r*rnd(.08,.24), c.clone().offsetHSL(.04,0,.14), 9, 7); } }
  for (let i=0;i<420;i++){ const p = inside(.02); if (p && p.distanceTo(n0) > rn+.05) ball(B, p, rnd(.012,.022), hsl(pick([.6,.78,.05]),.6,.55), 6, 4); }
  for (let i=0;i<22;i++){ const a = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(); if (a.dot(open) > .2) continue; const b = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(); if (b.dot(open) > .3) continue; const m = a.clone().add(b).multiplyScalar(.55); if (m.distanceTo(n0) < rn+.1) m.sub(n0).setLength(rn+.35).add(n0); sweep(B, smooth([a.multiplyScalar(1.44),m,b.multiplyScalar(1.44)],16), () => .011, () => hsl(.42,.5,.6), 6); }
  // receptors on the skin
  for (let i=0;i<150;i++){ const d = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), r = 1.56-wob(d.x*1.5,d.y*1.5,d.z*1.5); if (d.dot(open)*r > .45) continue; const p = d.clone().multiplyScalar(r), H = rnd(.05,.12), c = hsl(pick([.08,.9,.6]),.75,.6); tube(B, [p,p.clone().addScaledVector(d,H)], () => .012, () => c, 5); ball(B, p.clone().addScaledVector(d,H), .025, c, 7, 5); }
  // outside, in the corners: viruses, bacteria, red blood cells
  const corner = []; for (const a of [-1,1]) for (const b of [-1,1]) for (const c of [-1,1]) corner.push(V(a,b,c)); corner.sort(() => Math.random()-.5);
  const virus = (p, r) => { const c = hsl(pick([0,.78,.27]),.6,.5); ball(B, p, r*.72, c, 20, 14); const n = r > .15 ? 34 : 16; for (let i=0;i<n;i++){ const y = 1-2*(i+.5)/n, s = Math.sqrt(1-y*y), a = i*2.39996, d = V(Math.cos(a)*s,y,Math.sin(a)*s); tube(B, [p.clone().addScaledVector(d,r*.7),p.clone().addScaledVector(d,r*.95)], () => r*.045, () => hsl(.05,.8,.6), 5); ball(B, p.clone().addScaledVector(d,r), r*.1, hsl(.03,.85,.58), 8, 6); } };
  const blood = (p, r) => { const q = spin(), S = 28, prof = [[0,.09],[.3,.1],[.55,.2],[.8,.26],[.95,.18],[1,0]], F = frame(B,p,r,q); for (const k of [-1,1]) for (let j=0;j<5;j++) for (let i=0;i<S;i++){ const a = i/S*TAU, b = (i+1)/S*TAU, f = (o,A,m) => [Math.cos(A)*o[0],k*o[1]*m,Math.sin(A)*o[0]]; const u = prof[j], v = prof[j+1]; F.loft([f(u,a,1),f(u,b,1),f(v,b,1),f(v,a,1)],[f(u,a,0),f(u,b,0),f(v,b,0),f(v,a,0)],C(.8,.13,.13)); } };
  const germ = (p, r) => { const q = spin(), F = frame(B,p,r,q), c = hsl(pick([.3,.48,.12]),.6,.5); F.tube([[-.5,0,0],[-.15,.06,0],[.2,.03,0],[.5,-.06,0]],.34,c,16); for (let i=0;i<4;i++){ const o = rnd(-.2,.2), u = rnd(-.2,.2); sweep(B, Array.from({length:22},(_,k) => F.f(-.75-k*.055,o+Math.sin(k*.7+i)*.09,u+Math.cos(k*.7+i)*.09)), () => r*.028, () => c.clone().offsetHSL(0,0,.15), 5); } for (let i=0;i<40;i++){ const a = rnd(0,TAU), x = rnd(-.55,.55); F.tube([[x,Math.cos(a)*.32,Math.sin(a)*.32],[x+.03,Math.cos(a)*.5,Math.sin(a)*.5]],.013,c,4); } };
  corner.forEach((c, i) => { const toOpen = c.dot(open), base = c.clone().multiplyScalar(1.27); [virus,blood,germ][i%3](base, rnd(.24,.33)); for (let j=0;j<3;j++) [virus,blood][j%2](c.clone().multiplyScalar(rnd(1.05,1.5)).add(V(rnd(-.4,.4),rnd(-.4,.4),rnd(-.4,.4))).clampScalar(-1.58,1.58), rnd(.05,.11)); });
  for (let i=0;i<5;i++){ const r = [.34,.26,.2,.15,.1][i], u = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)); u.addScaledVector(open,-u.dot(open)).setLength(rnd(.2,.95)); [blood,virus,germ][i%3](open.clone().multiplyScalar(rnd(1.15,1.4)).add(u), r); }
  for (const c of B.empty()) blood(c, rnd(.18,.3));
  return [B.cut(.5), beadMat];
}
