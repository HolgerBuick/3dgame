// More mathematical motifs: minimal surfaces, strange attractors, Hopf fibration, fractal tree, Kepler's nested solids.
import * as THREE from '../vendor/three.module.min.js';
import { CR, GRID } from './consts.js';
import { meshBuilder, sphereTpl, rnd, QI, beadMat, legoMat, pebbleMat } from './motifs.js';
import { V, C, hsl, WHITE, pick, rot, to, TAU, ball, tube, loft, scatter, X, Y, Z } from './scenes.js';

export const spin = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0,TAU),rnd(0,TAU),rnd(0,TAU)));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// The solid where f(x,y,z) > 0, on a grid of n boxes per small cube (marching tetrahedra). It is closed with a flat wall at every cut,
// so nothing has to be cut later on. col(x,y,z,wall) gives the colour, wall = 1 on the cut faces.
const TETS = [[1,2,4],[1,4,2],[2,1,4],[2,4,1],[4,1,2],[4,2,1]].map(([a,b]) => [0, a, a|b, 7]);
export function isoSolid(B, f, col, n){
  if (GRID === 2) n = Math.round(n*1.5);                              // the same fineness for bigger cells
  const G = GRID, N = n*G, M = N+1, h = 2*CR/N, F = new Float32Array(M*M*M), id = (i,j,k) => (i*M+j)*M+k, at = i => -CR+i*h, e = h*.3;
  for (let i=0;i<M;i++) for (let j=0;j<M;j++) for (let k=0;k<M;k++) F[id(i,j,k)] = f(at(i),at(j),at(k)) || 1e-6;
  for (let cell=0;cell<G*G*G;cell++){
    const o = [Math.floor(cell/(G*G))*n, (Math.floor(cell/G)%G)*n, (cell%G)*n], lo = o.map(v => at(v)+2e-4), hi = o.map(v => at(v+n)-2e-4), pos = [], nor = [], idx = [], cs = [], seen = new Map();
    const point = (a, b) => {                                       // where the surface crosses the line between two grid points
      const key = Math.min(a,b)*M*M*M+Math.max(a,b); let r = seen.get(key); if (r !== undefined) return r;
      const t = F[a]/(F[a]-F[b]), P = [0,1,2].map(q => { const w = [M*M,M,1][q], ga = Math.floor(a/w)%M, gb = Math.floor(b/w)%M; return at(ga+(gb-ga)*t); });
      const g = [f(P[0]-e,P[1],P[2])-f(P[0]+e,P[1],P[2]), f(P[0],P[1]-e,P[2])-f(P[0],P[1]+e,P[2]), f(P[0],P[1],P[2]-e)-f(P[0],P[1],P[2]+e)], L = Math.hypot(...g) || 1, c = col(P[0],P[1],P[2],0);
      r = pos.length/3; pos.push(...P.map((v,q) => clamp(v,lo[q],hi[q]))); nor.push(g[0]/L,g[1]/L,g[2]/L); cs.push(c); seen.set(key, r); return r;
    };
    const tri = (a, b, c) => { if (a === b || b === c || a === c) return; const p = q => pos[a*3+q], u = [0,1,2].map(q => pos[b*3+q]-p(q)), v = [0,1,2].map(q => pos[c*3+q]-p(q)), d = (u[1]*v[2]-u[2]*v[1])*nor[a*3]+(u[2]*v[0]-u[0]*v[2])*nor[a*3+1]+(u[0]*v[1]-u[1]*v[0])*nor[a*3+2]; d > 0 ? idx.push(a,b,c) : idx.push(a,c,b); };
    for (let i=0;i<n;i++) for (let j=0;j<n;j++) for (let k=0;k<n;k++){
      const c = Array.from({length:8}, (_, q) => id(o[0]+i+(q>>2), o[1]+j+((q>>1)&1), o[2]+k+(q&1))); let m = 0; for (const q of c) if (F[q] > 0) m++; if (m === 0 || m === 8) continue;
      for (const T of TETS){ const vs = T.map(q => c[q]), I = vs.filter(q => F[q] > 0), O = vs.filter(q => F[q] <= 0); if (!I.length || !O.length) continue;
        if (I.length === 1) tri(...O.map(q => point(I[0],q))); else if (O.length === 1) tri(...I.map(q => point(q,O[0]))); else { const a = point(I[0],O[0]), b = point(I[0],O[1]), d = point(I[1],O[1]), g = point(I[1],O[0]); tri(a,b,d); tri(a,d,g); } }
    }
    for (let ax=0;ax<3;ax++) for (const sg of [-1,1]){               // walls: the solid part of each little square, as two triangles
      const u = (ax+1)%3, v = (ax+2)%3, fix = o[ax]+(sg > 0 ? n : 0), nn = [0,0,0]; nn[ax] = sg; const node = (a,b) => { const g = [0,0,0]; g[ax] = fix; g[u] = o[u]+a; g[v] = o[v]+b; return g; }, val = g => F[id(...g)], made = new Map();
      const vert = p => { const key = p.map(x => Math.round(x*4096)).join(); let r = made.get(key); if (r === undefined){ const w = p.map(at); r = pos.length/3; pos.push(...w.map((x,q) => clamp(x,lo[q],hi[q]))); nor.push(...nn); cs.push(col(w[0],w[1],w[2],1)); made.set(key, r); } return r; };
      for (let a=0;a<n;a++) for (let b=0;b<n;b++) for (const T of [[node(a,b),node(a+1,b),node(a+1,b+1)],[node(a,b),node(a+1,b+1),node(a,b+1)]]){
        const poly = []; for (let q=0;q<3;q++){ const p = T[q], r = T[(q+1)%3], fp = val(p), fr = val(r); if (fp > 0) poly.push(p); if (fp > 0 !== fr > 0){ const flip = p.join() > r.join(), [s,t,fs,ft] = flip ? [r,p,fr,fp] : [p,r,fp,fr], k = fs/(fs-ft); poly.push(s.map((x,i) => x+(t[i]-x)*k)); } }
        for (let q=1;q+1<poly.length;q++) tri(vert(poly[0]),vert(poly[q]),vert(poly[q+1]));
      }
    }
    if (!idx.length) continue; let at0 = 0; B.add({n:pos.length/3, pos, nor, idx}, V(0,0,0), QI, [1,1,1], () => cs[at0++]);
  }
}
// A long smooth thread: one ring of corners per point, no joints. Far fewer triangles than tube(), and every piece can still be cut.
export function sweep(B, pts, r, col, seg = 8, closed = false){
  const n = pts.length-1, T = pts.map((p, i) => { const a = pts[i ? i-1 : closed ? n-1 : 0], b = pts[i < n ? i+1 : closed ? 1 : n]; return b.clone().sub(a).normalize(); }), rings = [], u = V(0,0,0), idx = [];
  u.crossVectors(T[0], Math.abs(T[0].y) < .8 ? Y : X).normalize(); const u0 = u.clone(); for (let j=0;j<seg;j++){ const k = (j+1)%seg; idx.push(j,k,seg+k, j,seg+k,seg+j); }
  for (let i=0;i<=n;i++){ u.addScaledVector(T[i], -u.dot(T[i])).normalize(); const e = closed && i === n ? u0 : u, w = T[i].clone().cross(e), R = r(i/n), pos = [], nor = []; for (let j=0;j<seg;j++){ const a = j/seg*TAU, c = Math.cos(a), d = Math.sin(a); nor.push(e.x*c+w.x*d, e.y*c+w.y*d, e.z*c+w.z*d); pos.push(pts[i].x+nor[j*3]*R, pts[i].y+nor[j*3+1]*R, pts[i].z+nor[j*3+2]*R); } rings.push({pos, nor, c:col(i/n)}); }
  for (let i=0;i<n;i++){ const a = rings[i], b = rings[i+1]; let k = 0; B.add({n:seg*2, pos:[...a.pos,...b.pos], nor:[...a.nor,...b.nor], idx}, V(0,0,0), QI, [1,1,1], () => k++ < seg ? a.c : b.c); }
  if (!closed) for (const i of [0,n]) ball(B, pts[i], r(i/n), rings[i].c, seg, 6);
}
// what is still missing in an almost empty cube: a small cluster of pearls of very different size
export function pearls(B, hue){ for (const c of B.empty()) for (let k=0;k<6;k++){ const r = .16*Math.pow(rnd(.3,1),2.2)+.02; ball(B, V(c.x+rnd(-.33,.33),c.y+rnd(-.33,.33),c.z+rnd(-.33,.33)), r, hsl(hue(c)+rnd(-.05,.05),.75,rnd(.5,.65)), 14, 10); } }

// ---------- Minimal surface: one skin that divides space into two mazes, one side warm, the other cool ----------
export function generateGyroid(){
  const S = Math.sin, K = Math.cos, B = meshBuilder(), kind = pick([
    (x,y,z) => S(x)*K(y)+S(y)*K(z)+S(z)*K(x),                                                                     // gyroid (Schoen 1970)
    (x,y,z) => S(x)*K(y)+S(y)*K(z)+S(z)*K(x),
    (x,y,z) => (K(x)+K(y)+K(z))*.95,                                                                              // Schwarz P
    (x,y,z) => (S(x)*S(y)*S(z)+S(x)*K(y)*K(z)+K(x)*S(y)*K(z)+K(x)*K(y)*S(z))*1.15,                                // Schwarz D
    (x,y,z) => (2*K(x)*K(y)+2*K(y)*K(z)+2*K(z)*K(x)-K(2*x)-K(2*y)-K(2*z))*.42]);                                  // Schoen's I-WP
  const k0 = rnd(2.5,3.1), grow = rnd(.22,.34), q = spin(), ph = [0,1,2].map(() => rnd(0,TAU)), p = V(0,0,0), wob = rnd(.12,.24), h1 = Math.random(), h2 = h1+rnd(.4,.6), span = rnd(.16,.26), dir = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize();
  // the pattern is turned, bent, and runs from wide to narrow: no two cubes are alike
  const g = (x,y,z) => { const s = 1+grow*(x*dir.x+y*dir.y+z*dir.z)/CR; p.set(x+wob*S(y*1.7+ph[0]),y+wob*S(z*1.7+ph[1]),z+wob*S(x*1.7+ph[2])).applyQuaternion(q).multiplyScalar(k0*s); return kind(p.x+ph[0],p.y+ph[1],p.z+ph[2]); };
  const thick = (x,y,z) => .082+.022*S(x*1.9+ph[1])*S(y*1.6+ph[2]), e = .02;                                     // half the thickness of the wall; g divided by its slope is the distance to the surface
  const skin = (x,y,z) => { const a = g(x,y,z), m = Math.hypot(g(x+e,y,z)-a, g(x,y+e,z)-a, g(x,y,z+e)-a)/e; return thick(x,y,z)-Math.abs(a)/(m+.25); };
  isoSolid(B, skin, (x,y,z,wall) => { const v = g(x,y,z), t = (x*dir.x+y*dir.y+z*dir.z)/CR*.5; if (wall) return hsl(.11,.5,.84); const u = V(x,y,z).applyQuaternion(q); return hsl((v > 0 ? h1 : h2)+t*span*2, .78, .53+.075*S(u.y*13+1.6*S(u.x*3.1)+S(u.z*2.3))); }, 14);
  return [B.cut(.5), beadMat];
}

// ---------- Strange attractor: the path of a point that never repeats itself, coloured by its speed ----------
const ATTRACTORS = [
  {f:(x,y,z) => [S1(y)-.19*x, S1(z)-.19*y, S1(x)-.19*z], s:[.1,.4,.9], dt:.12, n:3000},                                                   // Thomas
  {f:(x,y,z) => [-1.4*x-4*y-4*z-y*y, -1.4*y-4*z-4*x-z*z, -1.4*z-4*x-4*y-x*x], s:[-1.5,.5,1.2], dt:.012, n:2600},                       // Halvorsen
  {f:(x,y,z) => [10*(y-x), x*(28-z)-y, x*y-8/3*z], s:[1,1,20], dt:.0125, n:2600},                                                         // Lorenz
  {f:(x,y,z) => [(z-.7)*x-3.5*y, 3.5*x+(z-.7)*y, .6+.95*z-z*z*z/3-(x*x+y*y)*(1+.25*z)+.1*z*x*x*x], s:[.1,.1,0], dt:.026, n:2600},         // Aizawa
  {f:(x,y,z) => [y-3*x+2.7*y*z, 1.7*y-x*z+z, 2*x*y-9*z], s:[1,1,0], dt:.026, n:2600}];                                                   // Dadras
function S1(x){ return Math.sin(x); }
function orbit({f, s, dt, n}, jitter){
  let p = s.map(v => v+rnd(-jitter,jitter)); const out = [], add = (a,b,k) => a.map((v,i) => v+b[i]*k);
  for (let i=-600;i<n;i++){ for (let sub=0;sub<2;sub++){ const h = dt/2, a = f(...p), b = f(...add(p,a,h/2)), c = f(...add(p,b,h/2)), d = f(...add(p,c,h)); p = p.map((v,k) => v+h/6*(a[k]+2*b[k]+2*c[k]+d[k])); } if (i >= 0) out.push(p); }
  const lo = [0,1,2].map(k => Math.min(...out.map(q => q[k]))), hi = [0,1,2].map(k => Math.max(...out.map(q => q[k])));
  return out.map(q => V(...q.map((v,k) => (2*(v-lo[k])/(hi[k]-lo[k])-1))));                  // stretched to fill the cube from -1 to 1
}
export function generateAttractor(){
  const B = meshBuilder(), A = pick(ATTRACTORS), h0 = Math.random(), wide = rnd(.45,.75)*pick([-1,1]), q = pick([QI, rot(X,Math.PI/2), rot(Z,Math.PI/2), rot(Y,Math.PI/2)]);
  const draw = (pts, size, c, r0, hue, seg) => {                                                                // fast = thin and bright, slow = thick and deep
    const P = pts.map(p => p.clone().multiplyScalar(size).applyQuaternion(q).add(c)), sp = P.map((p,i) => i ? p.distanceTo(P[i-1]) : 0); sp[0] = sp[1]; const mx = [...sp].sort((a,b) => a-b)[Math.floor(sp.length*.96)], n = P.length-1;
    sweep(B, P, t => { const i = Math.round(t*n), v = Math.min(1,sp[i]/mx); return r0*(1.7-1.05*v)*Math.min(1,(1-t)*40+.1,t*40+.1); }, t => { const v = Math.min(1,sp[Math.min(n,Math.round(t*n))]/mx); return hsl(hue+v*wide,.82,.44+.2*v); }, seg); };
  const big = orbit(A, .05), R = CR-.09; draw(big, R, V(0,0,0), .044, h0, 8);
  for (let i=0;i<70;i++){ const p = big[Math.random()*big.length|0].clone().multiplyScalar(R).applyQuaternion(q), r = .025+.085*Math.pow(Math.random(),4); ball(B, p, r, pick([C(1,.95,.85),C(1,.8,.3),hsl(h0+.5,.8,.6)]), 14, 10); }          // drops on the thread
  const free = scatter(12, .52, .14, r => { const p = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR-r); return big.some((o,i) => i%6 === 0 && o.clone().multiplyScalar(R).applyQuaternion(q).distanceTo(p) < r+.05) ? null : p; }, [], 200);       // small relatives in the free corners
  const small = (c, s) => { const O = pick(ATTRACTORS), pts = orbit({...O, n:420}, .3); draw(pts, s, c, .014+s*.05, h0+rnd(-.2,.2), 6); }; for (const {p,r} of free) small(p, r*.72);
  for (const c of B.empty()) small(c, rnd(.36,.46));
  return [B.cut(.5), beadMat];
}

// ---------- Hopf fibration: circles, every one linked with every other, on nested rings ----------
export function generateHopf(){
  const B = meshBuilder(), h0 = Math.random(), q = pick([QI, rot(X,Math.PI/2), rot(Z,Math.PI/2)]), scale = CR*.965/3.5;
  const circle = (eta, phi, r, col, seg = 8) => {                                                              // the circle over one point of the sphere, by stereographic projection
    const n = eta > .8 ? 84 : 60, c = Math.cos(eta), s = Math.sin(eta), P = Array.from({length:n+1}, (_, i) => { const t = i/n*TAU, w = 1-s*Math.sin(t+phi); return V(c*Math.cos(t)/w, s*Math.cos(t+phi)/w, c*Math.sin(t)/w).multiplyScalar(scale).applyQuaternion(q); });
    P[n].copy(P[0]); sweep(B, P, t => r*(.72+.28*Math.pow(Math.sin(t*Math.PI),2)), typeof col === 'function' ? col : () => col, seg, true); };
  const rings = [{e:.24, n:7, r:.06, w:0, k:1},{e:.52, n:pick([11,13]), r:.044, w:rnd(.05,.1), k:pick([2,3])},{e:.78, n:pick([15,17,19]), r:.055, w:rnd(.04,.08), k:pick([3,4,5])},{e:.97, n:pick([22,26,30]), r:.044, w:rnd(.03,.05), k:pick([2,3,5])}];
  rings.forEach((R, j) => { const p0 = rnd(0,TAU), gap = j > 1 ? pick([0,0,3,4]) : 0; for (let i=0;i<R.n;i++){ if (gap && i%gap === gap-1) continue; const phi = p0+i/R.n*TAU, hue = h0+j*.19+i/R.n*(j%2 ? .55 : -.4), thick = R.r*(.65+.7*Math.pow(Math.sin(i*1.7+j),2)); circle(R.e+R.w*Math.sin(R.k*phi), phi, thick, t => hsl(hue+.07*Math.sin(t*TAU),.8,.5+.1*Math.sin(t*TAU*2)), 8); } });
  circle(.0001, 0, .075, t => (t*24|0)%2 ? C(1,.84,.4) : C(.95,.62,.18), 12);                                      // the core ring and the axis, both golden
  { const a = V(0,1,0).applyQuaternion(q); tube(B, Array.from({length:25}, (_, i) => a.clone().multiplyScalar(-CR*.95+i/24*CR*1.9)), t => .035+.02*Math.cos(t*TAU*6), t => (t*24|0)%2 ? C(1,.84,.4) : C(.95,.62,.18), 12); for (const s of [-1,1]) for (const [d,r] of [[.93,.1],[.72,.07],[.56,.05]]) ball(B, a.clone().multiplyScalar(s*CR*d), r, C(1,.88,.5), 18, 12); }
  const lim = CR-.05; for (let j=0;j<8;j++){ const c = V(j&1 ? 1 : -1, j&2 ? 1 : -1, j&4 ? 1 : -1), hue = h0+j*.125, n = 6+(Math.random()*4|0); for (let i=0;i<n;i++){ const r = .4*Math.pow(.8,i)*rnd(.85,1.05), p = c.clone().multiplyScalar(lim-r).add(V(-c.x*rnd(0,.3)*(i?1:0),-c.y*rnd(0,.3)*(i?1:0),-c.z*rnd(0,.3)*(i?1:0))), o = spin(), P = k => V(Math.cos(k),0,Math.sin(k)).multiplyScalar(r*.86).applyQuaternion(o).add(p); sweep(B, Array.from({length:37}, (_, t) => P(t%36/36*TAU)), () => r*.1, () => hsl(hue+i*.06,.78,.56), 9, true); } }      // linked rings in the corners
  pearls(B, c => h0+.2*(c.x+c.y));
  return [B.cut(.5), beadMat];
}

// ---------- Fractal tree: every branch splits into smaller copies of itself; the roots do the same below ----------
export function generateFractalTree(){
  const B = meshBuilder(), h0 = pick([.92,.05,.13,.3,.78,.55]), golden = 2.39996, bark = pick([C(.4,.26,.18),C(.3,.24,.3),C(.55,.42,.34)]), yb = -CR/3+rnd(-.12,.05), tips = [], lim = CR-.07;
  const inside = p => Math.abs(p.x) < lim && Math.abs(p.z) < lim && p.y < lim && p.y > -lim;
  const grow = (p, d, L, r, k, max, root, turn) => {                                                            // one branch, slightly bent, then its children
    const side = V(-d.z,.02,d.x).normalize(), bend = L*rnd(-.12,.12), e = p.clone().addScaledVector(d,L); if (!inside(e)){ e.set(clamp(e.x,-lim,lim),clamp(e.y,-lim,lim),clamp(e.z,-lim,lim)); if (e.distanceTo(p) < L*.35){ tips.push({p, d, k, root}); return; } }
    const mid = p.clone().add(e).multiplyScalar(.5).addScaledVector(side,bend), r2 = r*.66, col = t => root ? bark.clone().lerp(hsl(h0+.5,.5,.5),clamp((k+t)/max,0,1)*.75) : bark.clone().lerp(hsl(h0+.04*k,.6,.5),Math.pow((k+t)/max,1.6)*.8);
    tube(B, L > .2 ? [p,mid,e] : [p,e], t => r+(r2-r)*t, col, r > .05 ? 12 : r > .02 ? 7 : 5);
    if (k+1 >= max){ tips.push({p:e, d, k, root}); return; } const n = k === 0 ? (root ? 6 : 4) : k < 3 ? 3 : 2, a1 = V(d.y,-d.x,.01+d.z*.2).cross(d).normalize(), a2 = d.clone().cross(a1), start = turn+golden;
    for (let i=0;i<n;i++){ const a = start+i/n*TAU+rnd(-.25,.25), open = root ? (k === 0 ? rnd(.75,1.35) : rnd(.35,.8)) : (k === 0 ? rnd(.62,1.1) : rnd(.38,.78)), nd = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(a1,Math.sin(open)*Math.cos(a)).addScaledVector(a2,Math.sin(open)*Math.sin(a)); nd.y += root ? -.12 : .06; nd.normalize(); grow(e, nd, L*(root && k === 0 ? rnd(1.3,2) : rnd(.7,.9)), r2, k+1, max, root, a); }
    if (k > 0 && k < 4 && Math.random() < .5) grow(e, d, L*rnd(.6,.75), r2*.8, k+2, max, root, start);
  };
  grow(V(0,yb-.05,0), V(rnd(-.12,.12),1,rnd(-.12,.12)).normalize(), rnd(.6,.7), .17, 0, 7, false, rnd(0,TAU)); grow(V(0,yb+.05,0), V(rnd(-.1,.1),-1,rnd(-.1,.1)).normalize(), .3, .17, 0, 6, true, rnd(0,TAU));
  { const n = 26, w = [rnd(0,TAU),rnd(0,TAU)], g = 2*CR/n; for (let i=0;i<n;i++) for (let j=0;j<n;j++){ const x = -CR+(i+.5)*g, z = -CR+(j+.5)*g, d = Math.hypot(x,z), a = Math.atan2(z,x), s = Math.sin(d*7-a*2+w[0]); if (d > .92+.2*Math.sin(a*5+w[1])) continue; B.add(BOX, V(x,yb-.05,z), QI, [g*.94,.07+.03*s,g*.94], hsl(h0+.42+.06*s,.42,.34+.09*s)); } }            // ground: a disc with a spiral pattern
  const blossom = (p, d, s, hue) => { const u = V(d.z,.1,-d.x).cross(d).normalize(), v = d.clone().cross(u), n = 5; for (let i=0;i<n;i++){ const a = i/n*TAU; ball(B, p.clone().addScaledVector(u,Math.cos(a)*s*.6).addScaledVector(v,Math.sin(a)*s*.6).addScaledVector(d,s*.1), [s*.44,s*.2,s*.44], hsl(hue,.7,rnd(.62,.74)), 7, 5, to(d)); } ball(B, p.clone().addScaledVector(d,s*.18), s*.27, C(1,.85,.35), 7, 5); };
  for (const {p,d,root} of tips){ if (root){ if (Math.random() < .8) ball(B, p, rnd(.015,.055), hsl(h0+.5+rnd(-.06,.06),.65,.6), 8, 6); continue; } const t = (p.y+CR)/(2*CR), hue = h0+.16*Math.atan2(p.z,p.x)/Math.PI+t*.1, s = .035+.075*Math.pow(Math.random(),2.2); if (Math.random() < .34) blossom(p, d, s*1.15, hue); else for (let i=0;i<2;i++) ball(B, p.clone().add(V(rnd(-.05,.05),rnd(-.04,.05),rnd(-.05,.05))), [s*rnd(.5,.9),s*rnd(.25,.5),s*rnd(.6,1)], hsl(hue+rnd(-.03,.03),.62,rnd(.42,.6)), 7, 5, spin()); }
  for (let i=0;i<110;i++){ const p = V(rnd(-1,1)*lim,rnd(yb+.1,lim),rnd(-1,1)*lim); ball(B, p, [rnd(.02,.05),.009,rnd(.03,.065)], hsl(h0+rnd(-.08,.08),.75,.68), 6, 4, spin()); }                 // falling petals
  for (const c of B.empty()) for (let i=0;i<7;i++) { const s = .03+.12*Math.pow(Math.random(),2); blossom(c.clone().add(V(rnd(-.36,.36),rnd(-.36,.36),rnd(-.36,.36))), V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), s, h0+rnd(-.12,.12)); }
  return [B.cut(.5), legoMat];
}
const BOX = (() => { const g = new THREE.BoxGeometry(1,1,1); return {n:g.attributes.position.count, pos:Array.from(g.attributes.position.array), nor:Array.from(g.attributes.normal.array), idx:Array.from(g.index.array)}; })();

// ---------- Kepler's nested solids: the five regular bodies one inside the other, and their stars and relatives in between ----------
const SOLIDS = (() => {
  const F = (1+Math.sqrt(5))/2, unit = a => { const v = a.map(p => V(...p)), L = v[0].length(); return v.map(p => p.multiplyScalar(1/L)); }, pm = [-1,1];
  const cube = [], tetra = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]], octa = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], icosa = [], dode = [], cubo = [];
  for (const a of pm) for (const b of pm){ for (const c of pm){ cube.push([a,b,c]); dode.push([a,b,c]); } icosa.push([0,a,b*F],[a,b*F,0],[b*F,0,a]); dode.push([0,a/F,b*F],[a/F,b*F,0],[b*F,0,a/F]); cubo.push([a,b,0],[0,a,b],[b,0,a]); }
  return [tetra,cube,octa,dode,icosa,cubo].map(a => { const v = unit(a); let m = 9; for (let i=1;i<v.length;i++) m = Math.min(m, v[0].distanceTo(v[i])); const edges = [], faces = new Map();
    for (let i=0;i<v.length;i++) for (let j=i+1;j<v.length;j++){ if (v[i].distanceTo(v[j]) < m*1.01) edges.push([i,j]); for (let k=j+1;k<v.length;k++){ const n = v[j].clone().sub(v[i]).cross(v[k].clone().sub(v[i])); if (n.length() < 1e-6) continue; n.normalize(); let d = n.dot(v[i]); if (d < 0){ n.negate(); d = -d; } if (v.every(p => p.dot(n) < d+1e-6)) faces.set(n.toArray().map(x => Math.round(x*100)).join(), {n, d}); } }
    return {v, edges, faces:[...faces.values()].map(({n,d}) => { const on = v.filter(p => Math.abs(p.dot(n)-d) < 1e-6), c = n.clone().multiplyScalar(d), u = on[0].clone().sub(c).normalize(), w = n.clone().cross(u); return {n, c, p:on.sort((a,b) => Math.atan2(a.clone().sub(c).dot(w),a.clone().sub(c).dot(u))-Math.atan2(b.clone().sub(c).dot(w),b.clone().sub(c).dot(u)))}; })}; });
})();
export function generatePlatonic(){
  const B = meshBuilder(), h0 = Math.random(), [tetra,cube,octa,dode,icosa] = SOLIDS, dir = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), shade = (p, h, s = .75, l = .52) => hsl(h+.17*p.dot(dir)/CR,s,l+.06*p.y/CR);
  const T = (S, R, q, c) => S.v.map(p => p.clone().multiplyScalar(R).applyQuaternion(q).add(c));
  const frame = (S, R, q, r, h, c = V(0,0,0), knob = 1.9) => { const P = T(S,R,q,c); for (const [i,j] of S.edges) tube(B, [P[i],P[i].clone().lerp(P[j],.5),P[j]], t => r*(1-.35*Math.sin(t*Math.PI)), t => shade(P[i].clone().lerp(P[j],t),h), r > .03 ? 12 : 7); for (const p of P) ball(B, p, r*knob, shade(p,h,.7,.66), r > .03 ? 18 : 10, r > .03 ? 12 : 7); };
  const solid = (S, R, q, c, col, star = 0) => { const P = v => v.clone().multiplyScalar(R).applyQuaternion(q).add(c); S.faces.forEach((f,i) => { const p = f.p.map(P), k = col(i,f); loft(B, p, p.map(() => c.clone()), k); if (star) loft(B, p, p.map(() => P(f.c.clone().addScaledVector(f.n,star))), k.clone().offsetHSL(0,0,.05)); }); };
  const rc = CR*.93, q0 = QI, flip = pick([QI, rot(Y,Math.PI/2)]), rt = (rc-.05)*Math.sqrt(3); frame(cube, rc*Math.sqrt(3), q0, .058, h0);
  frame(tetra, rt, flip, .05, h0+.17); if (Math.random() < .5) frame(tetra, rt, flip.clone().multiply(rot(Y,Math.PI/2)), .034, h0+.3);                 // one or two tetrahedra (Kepler's star) on the corners of the cube
  const q1 = spin(), q2 = pick([q1, spin()]); frame(dode, 1.12, q1, .046, h0+.5); frame(icosa, .82, q2, .038, h0+.68); frame(octa, .56, spin(), .032, h0+.84);
  solid(pick([dode,icosa,octa]), .27, spin(), V(0,0,0), i => hsl(.09+.05*(i%3),.9,.55), rnd(.5,.9));                                            // golden star in the middle
  const near = (p, r) => { for (const [i,j] of cube.edges){ const a = cube.v[i], b = cube.v[j], d = b.clone().sub(a), t = clamp(p.clone().divideScalar(rc*Math.sqrt(3)).sub(a).dot(d)/d.lengthSq(),0,1); if (a.clone().addScaledVector(d,t).multiplyScalar(rc*Math.sqrt(3)).distanceTo(p) < r+.07) return true; } return false; };
  const taken = [{p:V(0,0,0), r:.95}]; scatter(90, .46, .05, r => { const p = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR-r); return near(p,r*.8) ? null : p; }, taken, 90).forEach(({p,r}) => { const S = pick(SOLIDS), star = Math.random() < .45 ? rnd(.35,1) : 0, h = h0+Math.random()*.9, s = rnd(.55,.85); solid(S, r*(star ? .62 : .95), spin(), p, i => shade(p,h+(i%2)*.06,s,.45+.05*(i%4)), star); });
  for (const c of B.empty()) solid(pick(SOLIDS), rnd(.25,.35), spin(), c, i => hsl(h0+i*.05,.7,.55), rnd(.3,.8));
  return [B.cut(.5), beadMat];
}
