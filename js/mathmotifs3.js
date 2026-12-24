// Mathematical motifs, third part: Voronoi foam, romanesco, seashells, one-sided surfaces, atomic orbitals, knots.
import * as THREE from '../vendor/three.module.min.js';
import { CR } from './consts.js';
import { meshBuilder, rnd, QI, beadMat, legoMat, pebbleMat } from './motifs.js';
import { V, C, hsl, WHITE, pick, rot, to, TAU, ball, loft, scatter, X, Y, Z } from './scenes.js';
import { isoSolid, sweep, pearls, spin, clamp } from './mathmotifs2.js';

const GOLDEN = Math.PI*(3-Math.sqrt(5)), inCube = r => V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR-r);

// ---------- Voronoi foam: the seams between bubbles of very different size, like bone or soap, with a pearl in many a bubble ----------
export function generateFoam(){
  const B = meshBuilder(), dir = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), h0 = Math.random(), span = rnd(.25,.45)*pick([-1,1]), S = [];
  for (let t=0;t<4000 && S.length<95;t++){ const p = V(rnd(-1.15,1.15),rnd(-1.15,1.15),rnd(-1.15,1.15)).multiplyScalar(CR), k = clamp(.5+p.dot(dir)/CR*.42,0,1), gap = .34+.66*k*k; if (S.every(q => q.distanceTo(p) > gap)) S.push(p); }      // small bubbles on one side, big ones on the other
  const D = [0,0,0,0], near = (x,y,z) => { D.fill(1e9); let best = 0; for (let i=0;i<S.length;i++){ const q = S[i], d = (q.x-x)**2+(q.y-y)**2+(q.z-z)**2; if (d >= D[3]) continue; let j = 3; while (j > 0 && D[j-1] > d){ D[j] = D[j-1]; j--; } D[j] = d; if (j === 0) best = i; } for (let j=0;j<4;j++) D[j] = Math.sqrt(D[j]); return best; };
  const at = (x,y,z) => clamp(.5+(x*dir.x+y*dir.y+z*dir.z)/CR*.42,0,1), f = (x,y,z) => { near(x,y,z); return .07+.06*at(x,y,z)-(D[2]-D[0])*.8; };                    // solid where three bubbles are almost equally near
  isoSolid(B, f, (x,y,z,wall) => { near(x,y,z); const k = at(x,y,z), joint = clamp(1-(D[3]-D[0])*4,0,1), h = h0+span*k; return wall ? hsl(h+.03,.45,.8) : hsl(h+joint*.09,.72,.46+.2*joint+.05*Math.sin(x*9+y*7+z*8)); }, 14);
  S.forEach((p, i) => { if (Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)) > CR-.12) return; let m = 9; S.forEach((q, j) => { if (j !== i) m = Math.min(m, q.distanceTo(p)); }); const r = m*.5*rnd(.3,.72); if (Math.random() < .8) ball(B, p, Math.min(r, CR-Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))), Math.random() < .2 ? C(.98,.95,.88) : hsl(h0+.5+span*at(p.x,p.y,p.z)+rnd(-.08,.08),.8,rnd(.5,.62)), 22, 15); });
  return [B.cut(.5), beadMat];
}

// ---------- Romanesco: every bud is a small copy of the whole head, set in golden spirals ----------
export function generateRomanesco(){
  const B = meshBuilder(), h0 = pick([.24,.24,.3,.78,.9,.09]), K = CONE(9), k5 = CONE(5), k7 = CONE(7), kinds = [h0, h0+rnd(.04,.09), h0+pick([.5,.42,.58]), h0-rnd(.05,.1)];
  const bud = (p, d, L, w, lev, hue, tip) => {                                                                       // p foot, d direction, L length, w radius of the foot
    const q = to(d); if (lev === 3 || L < .13){ B.add(L > .09 ? k7 : k5, p.clone().addScaledVector(d,L*.42), q, [w,L*.9,w], hsl(hue-.035*tip,.5+.1*tip,.24+.42*tip), [1,.22]); return; }
    B.add(lev ? k5 : K, p.clone().addScaledVector(d,L*.44), q, [w*.9,L*.88,w*.9], hsl(hue+.02,.5,.17), [1,.03]);
    const g = lev ? .885 : L > 1.5 ? .955 : .93, n = Math.round(Math.log(lev ? .1 : .06)/Math.log(g)), u = V(1,0,0).applyQuaternion(q), v = V(0,0,1).applyQuaternion(q), a0 = rnd(0,TAU), H = Math.hypot(L,w), sa = w/H, ca = L/H, k = .56*Math.sqrt(TAU*sa*Math.log(1/g));
    for (let i=0;i<n;i++){ const o = Math.pow(g,i+.5), a = a0+i*GOLDEN, e = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a)), s = k*o*H, nd = e.clone().multiplyScalar(ca).addScaledVector(d,sa+.35).normalize(), c = p.clone().addScaledVector(d,L*(1-o)).addScaledVector(e,w*o*.9);      // each bud is smaller than the one before by the same factor
      bud(c.addScaledVector(nd,-s*.2), nd, s*1.7, s*1.04, lev+1, hue+(lev ? 0 : .03*(i%3-1)), lev ? Math.min(1,.1+.75*(1-o)+tip*.3) : 0); }
    if (lev) B.add(k5, p.clone().addScaledVector(d,L*.93), q, [w*.12,L*.2,w*.12], hsl(hue-.04,.6,.7), [1,.2]);
  };
  const heads = [], main = V(rnd(-.12,.12), -CR+.22, rnd(-.12,.12)), up = V(rnd(-.1,.1),1,rnd(-.1,.1)).normalize(); bud(main, up, 2.5, 1.2, 0, h0, .4); heads.push(...[0,.35,.75,1.2,1.6,2].map(t => ({p:main.clone().addScaledVector(up,t), r:1.2*(1-t/2.5)+.24})));
  scatter(26, .5, .11, r => { const p = inCube(r*1.02); return p; }, heads, 260).forEach(({p,r}, i) => { const out = V(p.x-main.x*.5, p.y*.55+.25, p.z-main.z*.5).normalize().add(V(rnd(-.35,.35),rnd(-.3,.3),rnd(-.35,.35))).normalize(); bud(p.clone().addScaledVector(out,-r*.7), out, r*1.45, r*.74, r > .2 ? 0 : 1, kinds[1+i%3], .4); });
  { const n = 13; for (let i=0;i<n;i++){ const a = i*GOLDEN, e = V(Math.cos(a),0,Math.sin(a)), s = V(-e.z,0,e.x), L = rnd(.95,1.3), w = rnd(.2,.32), y = -CR+.1+i*.006, P = (t,k) => { const c = main.clone().addScaledVector(e,.25+L*t).addScaledVector(s,k*w*Math.sin(Math.PI*(.12+.84*t))); c.y = y+.34*Math.pow(t,2)+.05*Math.abs(k); c.x = clamp(c.x,-CR+.03,CR-.03); c.z = clamp(c.z,-CR+.03,CR-.03); return c; }; for (let j=0;j<5;j++) for (const k of [-1,1]){ const A = [P(j/5,0),P(j/5,k),P((j+1)/5,k),P((j+1)/5,0)]; loft(B, A, A.map(o => o.clone().add(V(0,.022,0))), hsl(.31+.03*(i%3),.42,.24+.05*(j%2))); } sweep(B, Array.from({length:6}, (_, j) => P(j/5,0).add(V(0,.03,0))), t => .035*(1.1-t), () => hsl(.27,.4,.6), 6); } }      // leaves
  for (const c of B.empty()) bud(c.clone().add(V(0,-.3,0)), V(rnd(-.3,.3),1,rnd(-.3,.3)).normalize(), .62, .3, 0, pick(kinds), .4);
  return [B.cut(.55), legoMat];
}
function CONE(n){                                                                                                    // unit cylinder along y, smooth sides and a top
  const pos = [], nor = [], idx = []; for (let i=0;i<=n;i++){ const a = i/n*TAU; for (const y of [-.5,.5]){ pos.push(Math.cos(a),y,Math.sin(a)); nor.push(Math.cos(a),.3,Math.sin(a)); } } for (let i=0;i<n;i++) idx.push(i*2,i*2+1,i*2+3,i*2,i*2+3,i*2+2);
  const c = pos.length/3; pos.push(0,.5,0); nor.push(0,1,0); for (let i=0;i<n;i++){ const a = i/n*TAU; pos.push(Math.cos(a),.5,Math.sin(a)); nor.push(Math.cos(a)*.4,1,Math.sin(a)*.4); } for (let i=0;i<n;i++) idx.push(c,c+1+(i+1)%n,c+1+i);
  return {n:pos.length/3, pos, nor, idx};
}

// ---------- Seashells: one formula (Raup 1966) with a few numbers changed; the skins are drawn by cellular automata ----------
export function generateShells(){
  const B = meshBuilder(), h0 = Math.random(), warm = [[.06,.55,.9],[.03,.6,.86],[.1,.45,.92],[.94,.5,.88],[.55,.35,.88],[.75,.35,.88]];
  const KIND = {nautilus:{k:.175,T:0,R:1,a:.62,b:.72,turns:3.1,rib:0}, turbo:{k:.13,T:1.5,R:.62,a:.6,b:.62,turns:5,rib:.03}, tower:{k:.062,T:4.4,R:.5,a:.52,b:.62,turns:9.5,rib:.06}, conch:{k:.15,T:1.7,R:.55,a:.62,b:1.0,turns:4.6,rib:.17}, ammonite:{k:.085,T:0,R:1,a:.36,b:.4,turns:5.6,rib:.1}, whelk:{k:.1,T:2.5,R:.5,a:.55,b:.8,turns:6,rib:.09}};
  const shell = (name, c, size, q) => {
    const K = KIND[name], hand = Math.random() < .85 ? 1 : -1, big = size > .5, per = big ? 34 : size > .25 ? 24 : 16, M = big ? 30 : size > .25 ? 18 : 11, N = Math.round(K.turns*per), ribs = pick([9,11,13]), [bh,bs,bl] = pick(warm), dark = hsl(bh+rnd(-.05,.05),rnd(.55,.8),rnd(.26,.42)), light = hsl(bh+rnd(-.02,.02),bs,bl), end = K.turns*TAU, G = [];
    const rule = pick([30,90,110,150,18]), W = M*2; let row = Array.from({length:W}, () => Math.random() < .3 ? 1 : 0); const rows = [], stripes = Math.random() < .3; for (let i=0;i<=N;i++){ rows.push(row); if (i%(big?2:1) === 0) row = row.map((v, j) => (rule >> (row[(j+W-1)%W]*4+v*2+row[(j+1)%W])) & 1); if (i%23 === 22 && !row.some(v => v)) row = row.map(() => Math.random() < .3 ? 1 : 0); }
    for (let i=0;i<=N;i++){ const th = i/N*end, g = Math.exp(K.k*(th-end)), rib = 1+K.rib*Math.pow(.5+.5*Math.sin(th*ribs/TAU*TAU/ (1) ),3), P = []; for (let j=0;j<M;j++){ const s = j/M*TAU, r = K.R+K.a*Math.cos(s)*rib, y = -K.T+K.b*Math.sin(s)*rib; P.push(V(r*Math.cos(th),y,r*Math.sin(th)*hand).multiplyScalar(g)); } G.push(P); }
    let lo = V(9,9,9), hi = V(-9,-9,-9); for (const P of G) for (const p of P){ lo.min(p); hi.max(p); } const mid = lo.clone().add(hi).multiplyScalar(.5), sc = size/(hi.clone().sub(lo).length()*.5)*1.12, put = p => p.clone().sub(mid).multiplyScalar(sc).applyQuaternion(q).add(c);
    const Q = G.map(P => P.map(put)), nrm = Q.map((P, i) => P.map((p, j) => { const a = Q[Math.min(N,i+1)][j].clone().sub(Q[Math.max(0,i-1)][j]), b = P[(j+1)%M].clone().sub(P[(j+M-1)%M]), n = a.cross(b).normalize(), m = V(0,0,0); m.copy(P[0]).add(P[M>>1]).multiplyScalar(.5); return n.dot(p.clone().sub(m)) < 0 ? n.negate() : n; }));
    const paint = (i, j) => { const u = Math.min(1,Math.max(0,(N-i)/N)), on = stripes ? (i%(per/4|0)) < 2 : rows[i][j]; return (on ? dark.clone().lerp(light,.12) : light.clone()).offsetHSL(u*.05,0,-u*.06); }, idx = []; for (let j=0;j<M;j++){ const k = (j+1)%M; idx.push(j,k,M+k,j,M+k,M+j); }
    for (let i=0;i<N;i++){ const pos = [], nor = [], cs = []; for (const e of [i,i+1]) for (let j=0;j<M;j++){ pos.push(...Q[e][j].toArray()); nor.push(...nrm[e][j].toArray()); cs.push(paint(e,j)); } let n = 0; B.add({n:M*2, pos, nor, idx}, V(0,0,0), QI, [1,1,1], () => cs[n++]); }
    const E = Q[N], m = E.reduce((a,p) => a.add(p), V(0,0,0)).multiplyScalar(1/M), back = Q[Math.max(0,N-Math.round(per*.16))].reduce((a,p) => a.add(p), V(0,0,0)).multiplyScalar(1/M); for (let j=0;j<M;j++) loft(B, [E[j],E[(j+1)%M],m], [back,back,back], hsl(bh-.03,.5,.62)); sweep(B, [...E,E[0]], () => size*.022, () => hsl(bh,.4,.93), 6, true);      // mouth and lip
  };
  const names = Object.keys(KIND), first = pick(['nautilus','conch','turbo','whelk']), c0 = V(rnd(-.15,.15),rnd(-.15,.15),rnd(-.15,.15)), taken = [{p:c0, r:.98}]; shell(first, c0, 1.38, spin());
  scatter(46, .62, .13, inCube, taken, 200).forEach(({p,r}, i) => i%5 === 4 && r < .3 ? star(p, r) : shell(pick(names), p, r*1.14, spin()));
  function star(p, r){ const q = spin(), c = hsl(pick([.03,.07,.96,.6]),.65,.55); for (let i=0;i<5;i++){ const a = i/5*TAU, d = V(Math.cos(a),0,Math.sin(a)).applyQuaternion(q); sweep(B, [p.clone(),p.clone().addScaledVector(d,r*.5),p.clone().addScaledVector(d,r*.95)], t => r*(.24-.17*t), t => c.clone().offsetHSL(0,0,.12*t), 8); for (let k=1;k<5;k++) ball(B, p.clone().addScaledVector(d,r*k*.2).add(V(0,r*(.24-.036*k),0).applyQuaternion(q)), r*.045, C(1,.92,.8), 6, 4); } }      // starfish
  for (let i=0;i<70;i++){ const r = .018+.05*Math.pow(Math.random(),3); ball(B, inCube(r), r, pick([C(.97,.95,.92),C(.95,.85,.82),C(.85,.88,.95)]), 12, 8); }        // pearls
  for (const c of B.empty()) shell(pick(names), c, .42, spin());
  return [B.cut(.5), beadMat];
}

// ---------- One-sided surfaces: a Klein bottle, seen through its own ribs, among Moebius bands ----------
function sheet(B, P, nu, nv, th, col, keep = () => true){                                                              // P(u,v), u and v from 0 to 1; a skin of thickness th made of small tiles
  const G = Array.from({length:nu+1}, (_, i) => Array.from({length:nv+1}, (_, j) => P(i/nu,j/nv))), e = 1e-3, N = G.map((R, i) => R.map((p, j) => P(i/nu+e,j/nv).sub(P(i/nu-e,j/nv)).cross(P(i/nu,j/nv+e).sub(P(i/nu,j/nv-e))).normalize().multiplyScalar(th/2)));
  for (let i=0;i<nu;i++) for (let j=0;j<nv;j++){ if (!keep(i,j)) continue; const I = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]], pos = [], nor = [], cs = [], c = [col((i+.5)/nu,(j+.5)/nv,1), col((i+.5)/nu,(j+.5)/nv,-1)];
    for (const s of [1,-1]) for (const [a,b] of I){ const p = G[a][b], n = N[a][b]; pos.push(p.x+n.x*s,p.y+n.y*s,p.z+n.z*s); const k = 2/th*s; nor.push(n.x*k,n.y*k,n.z*k); cs.push(c[s > 0 ? 0 : 1]); }
    const idx = [0,1,2,0,2,3,4,6,5,4,7,6]; for (let k=0;k<4;k++){ const m = (k+1)%4, [a,b] = I[k], [d,f] = I[m]; const di = a === d ? (a === i ? -1 : 1) : 0, dj = b === f ? (b === j ? -1 : 1) : 0; if (keep(i+di,j+dj,true)) continue; const at = pos.length/3, u = G[d][f].clone().sub(G[a][b]), w = u.cross(N[a][b]).normalize(); for (const q of [k,m,m+4,k+4]){ pos.push(pos[q*3],pos[q*3+1],pos[q*3+2]); nor.push(w.x,w.y,w.z); cs.push(c[0].clone().offsetHSL(0,-.2,.14)); } idx.push(at,at+1,at+2,at,at+2,at+3); }      // rims only where a neighbour is missing
    let n = 0; B.add({n:pos.length/3, pos, nor, idx}, V(0,0,0), QI, [1,1,1], () => cs[n++]); }
}
export function generateKlein(){
  const B = meshBuilder(), h0 = Math.random(), q0 = pick([QI, rot(X,Math.PI), rot(Z,Math.PI/2)]).clone().multiply(rot(Y,rnd(0,TAU))), taken = [];
  const bottle = (c, S, q, nu, nv, hue) => { const P = (u0,v0) => { const u = u0*Math.PI, v = v0*TAU, s = Math.sin(u), k = Math.cos(u), w = Math.cos(v), k2 = k*k, k3 = k2*k, k4 = k2*k2, k5 = k4*k, k6 = k4*k2, k7 = k6*k; return V(-2/15*k*(3*w-30*s+90*k4*s-60*k6*s+5*k*w*s), -1/15*s*(3*w-3*k2*w-48*k4*w+48*k6*w-60*s+5*k*w*s-5*k3*w*s-80*k5*w*s+80*k7*w*s)-2.1, 2/15*(3+5*k*s)*Math.sin(v)).multiplyScalar(S/2.35).applyQuaternion(q).add(c); };
    const ring = pick([6,8]), rib = nv/pick([4,5]); sheet(B, P, nu, nv, S*.034, (u,v,side) => hsl(hue+u*.75+(side < 0 ? .45 : 0),.8,(side > 0 ? .52 : .62)+.05*(Math.floor(u*nu/ring)%2)), (i,j) => i >= 0 && i < nu && (i%ring < ring/2 || ((j%nv)+nv)%rib < 2)); };      // hoops and staves: the neck that runs inside stays visible
  bottle(V(0,0,0), 1.6, q0, 144, 40, h0); for (const t of [-.95,-.45,0,.45,.95]) taken.push({p:V(0,t,0).applyQuaternion(q0), r:.62});
  const band = (c, R, q, twist, hue, waves = 0) => { const w = R*rnd(.26,.42), n = R > .4 ? 72 : R > .2 ? 48 : 32, s = R > .3 ? 4 : 2, P = (u,v) => { const a = u*TAU, b = a*twist/2, d = (v-.5)*w*2, r = R*.8+d*Math.cos(b); return V(r*Math.cos(a),d*Math.sin(b)+waves*R*.2*Math.sin(a*3),r*Math.sin(a)).applyQuaternion(q).add(c); };
    const two = Math.random() < .5; sheet(B, P, n, s, Math.max(.014,R*.045), (u,v,side) => { const i = Math.floor(u*n), j = Math.floor(v*s), chk = two ? (Math.floor(i/3)+j)%2 : Math.floor(i/4)%2; return hsl(hue+.35*Math.abs(Math.sin(u*Math.PI)),.78,chk ? .42 : .64); }, (i,j,rim) => rim ? j >= 0 && j < s : true); };
  scatter(30, .55, .14, inCube, taken, 260).forEach(({p,r}, i) => { if (i%9 === 5 && r > .2) bottle(p, r*.95, spin(), 48, 20, Math.random()); else band(p, r*.86, spin(), pick([1,1,3,3,5]), h0+Math.random()*.7, i%4 === 3 ? 1 : 0); });
  for (let i=0;i<60;i++){ const r = .015+.045*Math.pow(Math.random(),3); ball(B, inCube(r), r, hsl(h0+rnd(-.2,.4),.7,.68), 12, 8); }
  for (const c of B.empty()) band(c, .42, spin(), pick([1,3]), Math.random());
  return [B.cut(.5), beadMat];
}

// ---------- Atomic orbitals: the shapes in which electrons live (spherical harmonics), red and blue for the two signs ----------
const HARMONICS = [
  ['p', (x,y,z) => z], ['d', (x,y,z) => (3*z*z-1)/2], ['d', (x,y,z) => 2*x*y], ['d', (x,y,z) => 2*x*z], ['f', (x,y,z) => (5*z*z*z-3*z)/2], ['f', (x,y,z) => x*(5*z*z-1)*.92], ['f', (x,y,z) => 5.196*x*y*z], ['f', (x,y,z) => x*(x*x-3*y*y)],
  ['g', (x,y,z) => (35*z**4-30*z*z+3)/8], ['g', (x,y,z) => 2.6*x*y*(7*z*z-1)*.72], ['g', (x,y,z) => 3.08*x*z*(x*x-3*y*y)], ['g', (x,y,z) => (x*x-y*y)**2-4*x*x*y*y]];
export function generateOrbitals(){
  const B = meshBuilder(), h0 = Math.random(), O = [], qi = V(0,0,0), big = spin(); let lit = 0;
  const put = (p, R, Y0, q, hue) => O.push({p, R, Y:Y0, q:q.clone().invert(), a:hue, b:hue+pick([.5,.42,.58,.33])});
  put(V(rnd(-.1,.1),rnd(-.1,.1),rnd(-.1,.1)), 1.32, pick(HARMONICS.slice(4))[1], big, h0);
  const inBig = (p, r) => { for (let i=0;i<14;i++){ const e = V(Math.sin(i*2.4)*Math.cos(i),Math.cos(i*1.7),Math.sin(i*1.3)).normalize().multiplyScalar(r); if (val(O[0], p.x+e.x, p.y+e.y, p.z+e.z) > -.05) return true; } return val(O[0],p.x,p.y,p.z) > -.05; };
  function val(o, x, y, z){ const dx = x-o.p.x, dy = y-o.p.y, dz = z-o.p.z, r = Math.hypot(dx,dy,dz); if (r > o.R*1.12+.2) return o.R*1.0-r; if (r < 1e-6) return 0; qi.set(dx/r,dy/r,dz/r).applyQuaternion(o.q); const y0 = o.Y(qi.x,qi.y,qi.z); lit = y0; return o.R*Math.pow(Math.abs(y0),.8)-r; }
  scatter(24, .62, .27, inCube, [], 400).forEach(({p,r}) => { if (!inBig(p, r*.9)) put(p, r*.98, pick(HARMONICS)[1], spin(), h0+Math.random()*.6); });
  const f = (x,y,z) => { let m = -9; for (const o of O) m = Math.max(m, val(o,x,y,z)); return m; };
  isoSolid(B, f, (x,y,z,wall) => { let m = -9, o = O[0], s = 1; for (const k of O){ const v = val(k,x,y,z); if (v > m){ m = v; o = k; s = lit; } } const r = Math.hypot(x-o.p.x,y-o.p.y,z-o.p.z)/o.R, h = (s > 0 ? o.a : o.b)+.07*r; return wall ? hsl(h,.55,.8-.12*Math.sin(r*22)) : hsl(h,.8,.4+.22*r); }, 14);
  for (const o of O){ const n = o.R > 1 ? 3 : o.R > .4 ? 2 : 1; for (let i=0;i<n;i++){ const q = spin(), R = Math.min(o.R*(1.02+.06*i), CR-.03-Math.max(Math.abs(o.p.x),Math.abs(o.p.y),Math.abs(o.p.z))); if (R < .12) continue; const P = a => V(Math.cos(a)*R,0,Math.sin(a)*R).applyQuaternion(q).add(o.p); sweep(B, Array.from({length:61}, (_, k) => P(k%60/60*TAU)), () => .0095+.004*o.R, () => C(.85,.88,.98), 5, true); for (let e=0;e<1+i;e++) ball(B, P(rnd(0,TAU)), .03+.022*o.R, C(1,.86,.35), 14, 10); } ball(B, o.p, .035+.04*o.R, C(1,.95,.85), 14, 10); }      // paths with electrons, nucleus
  for (let i=0;i<50;i++){ const p = inCube(.05); if (f(p.x,p.y,p.z) < -.06) ball(B, p, .012+.035*Math.pow(Math.random(),3), hsl(h0+Math.random()*.6,.7,.7), 10, 7); }
  pearls(B, c => h0+.2*c.x);
  return [B.cut(.5), beadMat];
}

// ---------- Knots: a thick two-coloured rope in one of many mathematical knots, wrapped by a thread; loose links around it ----------
export function generateKnots(){
  const B = meshBuilder(), h0 = Math.random(), S = Math.sin, K = Math.cos, torus = (p, q) => t => V((2+K(q*t))*K(p*t),-1.5*S(q*t),(2+K(q*t))*S(p*t));
  const lis = (a, b, c, u, v) => t => V(K(a*t+u),K(b*t+v),K(c*t));
  const KN = [['trefoil',torus(2,3)],['cinquefoil',torus(2,5)],['8_19',torus(3,4)],['10_124',torus(3,5)],['7_1',torus(2,7)],['figure eight',t => V((2+K(2*t))*K(3*t),S(4*t)*1.3,(2+K(2*t))*S(3*t))],['5_2',lis(3,2,7,.7,.2)],['6_1',lis(3,2,5,1.5,.2)],['granny',t => V(-22*K(t)-128*S(t)-44*K(3*t)-78*S(3*t),-10*K(2*t)-27*S(2*t)+38*K(4*t)+46*S(4*t),70*K(3*t)-40*S(3*t))]];
  const curve = (f, n) => { const P = Array.from({length:n+1}, (_, i) => f(i%n/n*TAU)), lo = V(1e9,1e9,1e9), hi = lo.clone().negate(); for (const p of P){ lo.min(p); hi.max(p); } const m = lo.clone().add(hi).multiplyScalar(.5), d = hi.sub(lo).multiplyScalar(.5); return P.map(p => p.sub(m)).map(p => V(p.x/d.x,p.y/d.y,p.z/d.z)); };        // stretched into the cube from -1 to 1
  const [, f] = pick(KN), n = 420, r = rnd(.15,.18), R = CR-r-.05, q = pick([QI, rot(X,Math.PI/2), rot(Z,Math.PI/2)]), P = curve(f, n).map(p => p.multiplyScalar(R).applyQuaternion(q)), bands = 24+(Math.random()*20|0), w = rnd(.35,.8);
  const thick = t => r*(1+.16*S(t*TAU*5)), mind = (i) => { let m = 9; for (let j=0;j<n;j+=3){ const d = Math.min(Math.abs(i-j),n-Math.abs(i-j)); if (d > 32) m = Math.min(m, P[i].distanceTo(P[j])); } return m; }, fit = Array.from({length:n+1}, (_, i) => Math.min(1, mind(i%n)/(2.25*r)));
  sweep(B, P, t => thick(t)*Math.max(.5,fit[Math.round(t*n)]), t => { const b = (t*bands)%1; return hsl(h0+t*w*(t < .5 ? 2 : 2*(1/t-1)),.82,b < .16 ? .82 : b < .5 ? .44 : .56); }, 18, true);
  const W = Math.round(26+rnd(0,14)), M = 900, rib = []; for (let i=0;i<=M;i++){ const x = (i%M)/M*n, a = Math.floor(x), k = x-a, c = P[a].clone().lerp(P[a+1],k), d = P[(a+1)%n].clone().sub(P[(a-1+n)%n]).normalize(), e = V(0,1,0).cross(d); if (e.lengthSq() < .02) e.set(1,0,0).cross(d); e.normalize(); const g = d.clone().cross(e), ph = x/n*TAU*W, rr = thick(x/n)*Math.max(.5,fit[a])*1.2; rib.push(c.addScaledVector(e,K(ph)*rr).addScaledVector(g,S(ph)*rr)); }
  sweep(B, rib, () => r*.13, t => hsl(h0+.5+.2*S(t*TAU),.75,.68), 6, true); rib.forEach((p, i) => { if (i%19 === 0 && i < M) ball(B, p, r*(.2+.34*Math.pow(Math.random(),3)), i%38 ? C(.97,.95,.9) : C(1,.8,.32), 14, 10); });
  const far = (p, d) => P.every((o, i) => i%4 || o.distanceTo(p) > d+r*1.35); scatter(26, .42, .1, s => { const p = inCube(s*1.03); return far(p, s) ? p : null; }, [], 260).forEach(({p,r:s}) => { const g = curve(pick(KN)[1], s > .25 ? 150 : 90), o = spin(), h = Math.random(); sweep(B, g.map(v => v.multiplyScalar(s*.62).applyQuaternion(o).add(p)), () => s*.1, t => hsl(h+.3*S(t*Math.PI),.78,.55), 8, true); });      // small knots in the free corners
  for (const c of B.empty()){ const g = curve(pick(KN)[1], 120), o = spin(), h = Math.random(); sweep(B, g.map(v => v.multiplyScalar(.27).applyQuaternion(o).add(c)), () => .043, t => hsl(h+.3*S(t*Math.PI),.78,.55), 9, true); }
  return [B.cut(.5), beadMat];
}
