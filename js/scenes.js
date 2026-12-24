// Scenes: one connected picture that runs through the whole cube (not one object per cell), with big, medium and tiny things.
// Built for the SOLVED cube (half extent CR); everything that sticks out is cut off flat at the cube face by B.cut().
import * as THREE from '../vendor/three.module.min.js';
import { CR } from './consts.js';
import { makePattern, meshBuilder, boxTpl, cylTpl, sphereTpl, octaTpl, icoTpl, rnd, QI, vivid, makeRoot, ROOT_BAND, legoMat, beadMat, gemMat, plantMat, planetMat } from './motifs.js';
import { rod } from './mathmotifs.js';

export const X = new THREE.Vector3(1,0,0), Y = new THREE.Vector3(0,1,0), Z = new THREE.Vector3(0,0,1);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const C = (r, g, b) => new THREE.Color(r, g, b);
export const hsl = (h, s, l) => new THREE.Color().setHSL(((h%1)+1)%1, s, l);
export const WHITE = C(1,1,1), BLACK = C(.05,.05,.07);
export const pick = a => a[Math.random()*a.length|0];
export const rot = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
export const to = d => new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());       // turns "up" into direction d
export const TAU = Math.PI*2;
export const box  = (B, x, y, z, w, h, d, col, q) => B.add(boxTpl(), V(x,y,z), q || QI, [w,h,d], col);
export const ball = (B, p, r, col, w = 10, h = 7, q) => B.add(sphereTpl(w,h), p, q || QI, Array.isArray(r) ? r : [r,r,r], col);
export const cone = (B, x, y, z, r, h, col, seg = 10, q) => B.add(cylTpl(seg,false), V(x,y,z), q || QI, [r,h,r], col, [1,0]);   // centre at (x,y,z)
export const cyl  = (B, x, y, z, r, h, col, seg = 10, taper) => B.add(cylTpl(seg,false), V(x,y,z), QI, [r,h,r], col, taper);

// A solid between two outlines (arrays of the same number of points): hulls, sails, wings, sloping ground tiles
export function loft(B, a, b, col){
  const pos = [], nor = [], idx = [], cen = V(0,0,0), all = [...a, ...b], n = a.length; all.forEach(p => cen.addScaledVector(p, 1/all.length));
  const e1 = V(0,0,0), e2 = V(0,0,0), m = V(0,0,0);
  const tri = (p, q, r) => {
    e1.subVectors(q, p); e2.subVectors(r, p); const nn = V(0,0,0).crossVectors(e1, e2); if (nn.lengthSq() < 1e-14) return; nn.normalize();
    m.copy(p).add(q).add(r).multiplyScalar(1/3).sub(cen);
    const L = nn.dot(m) < 0 ? (nn.negate(), [p, r, q]) : [p, q, r];
    for (const v of L){ idx.push(pos.length/3); pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z); }
  };
  for (let i=0;i<n;i++){ const j = (i+1)%n; tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]); }
  for (let i=1;i<n-1;i++){ tri(a[0], a[i], a[i+1]); tri(b[0], b[i], b[i+1]); }
  B.add({n:pos.length/3, pos, nor, idx}, V(0,0,0), QI, [1,1,1], col);
}
// Ground or sea with a sloping surface: height h(x,z), colour col(x,z,height), flat underside at y0
export function terrain(B, N, h, col, y0, deep){
  const s = 2*CR/N, H = []; for (let i=0;i<=N;i++){ H.push([]); for (let k=0;k<=N;k++) H[i].push(h(-CR+i*s, -CR+k*s)); }
  for (let i=0;i<N;i++) for (let k=0;k<N;k++){
    const x0 = -CR+i*s, x1 = x0+s, z0 = -CR+k*s, z1 = z0+s, m = (H[i][k]+H[i+1][k]+H[i][k+1]+H[i+1][k+1])/4;
    loft(B, [V(x0,y0,z0),V(x1,y0,z0),V(x1,y0,z1),V(x0,y0,z1)], [V(x0,H[i][k],z0),V(x1,H[i+1][k],z0),V(x1,H[i+1][k+1],z1),V(x0,H[i][k+1],z1)], (c => { const d = deep || c.clone().multiplyScalar(.6); return (x, y) => y < y0+1e-4 ? d : c; })(col(x0+s/2, z0+s/2, m)));
  }
}
// Smooth tube along points, radius r(t), colour col(t)
export function tube(B, pts, r, col, seg = 8){
  const n = pts.length-1, thin = Math.max(r(0), r(.5), r(1)) < .02, c = cylTpl(thin ? Math.min(seg, 5) : seg, false);      // thin as a thread: few corners, no joints
  for (let i=0;i<n;i++){
    const a = pts[i], b = pts[i+1], d = b.clone().sub(a), L = d.length(), ra = r(i/n), rb = r((i+1)/n), m = Math.max(ra, rb); if (L < 1e-5) continue;
    B.add(c, a.clone().add(b).multiplyScalar(.5), to(d), [m, L, m], col((i+.5)/n), [ra/m, rb/m]);
    if (!thin) ball(B, b, rb, col((i+1)/n), seg, 5);
  }
}
// Random places for things of very different size: big ones first, the small ones fill the gaps
export function scatter(count, r0, r1, inside, taken = [], tries = 60){
  const out = [];
  for (let i=0;i<count;i++){
    const r = r0*Math.pow(r1/r0, i/Math.max(1,count-1))*rnd(.88,1.12);
    for (let t=0;t<tries;t++){
      const p = inside(r); if (!p) continue;
      if ([...taken, ...out].every(o => o.p.distanceTo(p) > o.r + r)){ out.push({p, r}); break; }
    }
  }
  return out;
}
export const waves = (n, amp, f0, f1) => { const w = Array.from({length:n}, () => [rnd(f0,f1)*(Math.random()<.5?-1:1), rnd(f0,f1), rnd(0,TAU), amp*rnd(.5,1)]); return (x, z) => w.reduce((s,[a,b,p,k]) => s + k*Math.sin(a*x+b*z+p), 0); };
export function cloud(B, c, r, col = C(.96,.97,1)){ for (let i=0;i<6;i++) ball(B, V(c.x+rnd(-1.2,1.2)*r, c.y+rnd(-.2,.25)*r, c.z+rnd(-.7,.7)*r), [r*rnd(.5,.85), r*rnd(.35,.55), r*rnd(.5,.8)], col, 9, 6); }
// nothing in a cell yet? a cloud or a few birds go there, always off centre
export function fillSky(B, col){ for (const c of B.empty()){ const p = c.add(V(rnd(-.22,.22),rnd(-.2,.2),rnd(-.22,.22))); if (Math.random() < .55) cloud(B, p, rnd(.12,.24), col); else for (let i=0;i<3;i++) bird(B, p.clone().add(V(rnd(-.25,.25),rnd(-.25,.25),rnd(-.25,.25))), rnd(.1,.22), rnd(0,TAU), pick([WHITE, C(.75,.2,.15), C(.2,.45,.8)])); } }
export function bird(B, c, s, a, col){ const q = rot(Y, a); ball(B, c, [s*.5,s*.13,s*.13], col, 7, 5, q);
  for (const k of [-1,1]){ const f = (x,y,z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(c); loft(B, [f(-.12,.03,0), f(.16,.03,0), f(.02,.36,k*.45), f(-.1,.36,k*.45)], [f(-.12,0,0), f(.16,0,0), f(.02,.33,k*.45), f(-.1,.33,k*.45)], col);
    loft(B, [f(.02,.36,k*.45), f(-.1,.36,k*.45), f(-.2,.26,k*.95)], [f(.02,.33,k*.45), f(-.1,.33,k*.45), f(-.2,.24,k*.95)], col); } }
export function pineTree(B, x, y, z, H, col, bark, snow){
  const n = H > .9 ? 5 : H > .5 ? 4 : 3, R = H*rnd(.2,.27); cyl(B, x, y+H*.12, z, H*.035, H*.24, bark, 7, [1.3,.9]);
  for (let l=0;l<n;l++){ const t = l/n, h = H*.88/n*1.7, yy = y+H*.14+t*H*.76, r = R*(1-t*.78); cone(B, x, yy+h/2, z, r, h, col.clone().offsetHSL(rnd(-.01,.01), 0, t*.06), 9);
    if (snow) cone(B, x, yy+h*.72, z, r*.52, h*.62, C(.95,.97,1), 9); }
}
export function leafTree(B, x, y, z, H, leaf, bark){
  const th = H*rnd(.38,.5), top = V(x+rnd(-.05,.05)*H, y+th, z+rnd(-.05,.05)*H); tube(B, [V(x,y-.02,z), V(x+rnd(-.02,.02)*H, y+th*.5, z), top], t => H*.05*(1.25-t*.6), () => bark, 7);
  const R = H*rnd(.24,.3), nb = H > .8 ? 9 : H > .45 ? 6 : 4;
  for (let i=0;i<nb;i++){ const a = i*2.4+rnd(0,1), e = i/nb, p = V(x+Math.cos(a)*R*.75*(1-e*.5), top.y+R*(.15+e*1.15), z+Math.sin(a)*R*.75*(1-e*.5)); if (i < 4) rod(B, cylTpl(5,false), top, p, H*.018, bark); ball(B, p, R*rnd(.5,.78), leaf().offsetHSL(0,0,e*.06), 9, 6); }
}

// ---------- Forest: hills, a stream with a pond, trees from seedling to giant, one of four seasons ----------
export function generateForest(){
  const B = meshBuilder(), season = pick(['spring','summer','autumn','winter']), y0 = -CR+ROOT_BAND, root = makeRoot(B, CR-.1);
  const w = waves(3, .13, .8, 2.2), a = rnd(0,TAU), off = rnd(-.5,.5), bend = rnd(1.2,2), ph = rnd(0,TAU);
  const stream = (x, z) => { const u = x*Math.cos(a)+z*Math.sin(a), v = -x*Math.sin(a)+z*Math.cos(a); return Math.abs(v - off - .3*Math.sin(u*bend+ph)); };
  const ground = (x, z) => { const s = stream(x, z); return y0 + .42 + w(x, z) - .3*Math.exp(-s*s*22); };
  const grass = {spring:[.27,.6,.42], summer:[.3,.6,.32], autumn:[.13,.55,.38], winter:[.58,.25,.92]}[season];
  terrain(B, 18, ground, (x, z) => stream(x,z) < .13 ? (season==='winter' ? hsl(.54,.55,.8) : hsl(.56,.75,rnd(.45,.55))) : stream(x,z) < .22 ? C(.72,.62,.42).multiplyScalar(rnd(.9,1.05)) : hsl(grass[0]+rnd(-.02,.02), grass[1], grass[2]*rnd(.88,1.08)), y0, C(.36,.25,.16));
  const leafOf = {spring:() => pick([hsl(rnd(.92,.97),.75,rnd(.72,.82)), hsl(.27,.6,.5), hsl(.0,.3,.92)]), summer:() => hsl(rnd(.17,.4),rnd(.45,.75),rnd(.24,.46)), autumn:() => hsl(rnd(.0,.14),rnd(.75,.95),rnd(.42,.55)), winter:() => hsl(rnd(.55,.62),.2,rnd(.86,.95))}[season];
  const spots = scatter(46, .31, .07, r => { const x = rnd(-CR+.12,CR-.12), z = rnd(-CR+.12,CR-.12); return stream(x,z) < .2+r*.3 ? null : V(x,0,z); });
  spots.forEach(({p, r}, i) => {
    const y = ground(p.x,p.z), H = Math.min(CR-.04-y, r*rnd(5.5,8.5)), bark = pick([C(.36,.23,.13), C(.45,.32,.2), C(.85,.84,.8)]);
    if (Math.random() < (season==='winter' ? .7 : .42)) pineTree(B, p.x, y, p.z, H, hsl(rnd(.36,.45),.5,rnd(.2,.3)), C(.33,.2,.11), season==='winter');
    else { const hue = leafOf(), one = Math.random() < .7; leafTree(B, p.x, y, p.z, H*.92, one ? () => hue.clone().offsetHSL(rnd(-.015,.015),0,rnd(-.05,.05)) : leafOf, bark); }
    if (i < 8){ const n = 5, s = rnd(0,TAU); for (let k=0;k<n;k++) root(V(p.x,y0,p.z), s+k/n*TAU+rnd(-.3,.3), rnd(.5,1.1)*(.5+r), .025+r*.06, 2, C(.8,.64,.42), y0, -1); }
  });
  for (let i=0;i<70;i++){ const x = rnd(-CR+.05,CR-.05), z = rnd(-CR+.05,CR-.05), y = ground(x,z), u = Math.random(); if (stream(x,z) < .15) continue;          // stones, flowers, toadstools
    if (u < .3) ball(B, V(x,y,z), [rnd(.03,.1),rnd(.03,.07),rnd(.03,.1)], hsl(.6,.05,rnd(.45,.65)), 7, 5);
    else if (u < .8){ if (season==='winter') continue; rod(B, cylTpl(4,false), V(x,y,z), V(x,y+.1,z), .008, C(.25,.55,.2)); ball(B, V(x,y+.11,z), .03, hsl(Math.random(),.85,.62), 6, 4); }
    else { cyl(B, x, y+.04, z, .022, .1, C(.95,.92,.82), 7); ball(B, V(x,y+.09,z), [.06,.04,.06], hsl(.0,.8,.45), 8, 5); } }
  const sky = season==='winter' ? C(.8,.85,.92) : C(.96,.97,1);
  for (let i=0;i<3;i++) cloud(B, V(rnd(-1,1)*CR*.8, CR-rnd(.12,.3), rnd(-1,1)*CR*.8), rnd(.14,.3), sky);
  for (let i=0;i<7;i++) bird(B, V(rnd(-1.4,1.4), rnd(.5,1.4), rnd(-1.4,1.4)), rnd(.09,.2), rnd(0,TAU), pick([BLACK, C(.7,.2,.15), C(.95,.95,.95), C(.2,.45,.8)]));
  if (season==='winter') for (let i=0;i<140;i++) ball(B, V(rnd(-CR,CR), rnd(-.6,CR), rnd(-CR,CR)), rnd(.01,.024), WHITE, 5, 4);
  if (season==='autumn') for (let i=0;i<90;i++) B.add(octaTpl(), V(rnd(-CR,CR), rnd(-1,CR-.2), rnd(-CR,CR)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0,6),rnd(0,6),0)), [.035,.006,.022], leafOf());
  fillSky(B, sky);
  return [B.cut(), plantMat];
}

// ---------- Fish: a current winds through the cube; shoals of small fish, a few big ones, one giant ----------
export function generateFish(){
  const B = meshBuilder(), axis = V(rnd(-.5,.5),1,rnd(-.5,.5)).normalize(), cen = V(rnd(-.4,.4),0,rnd(-.4,.4)), w1 = waves(2,.7,.6,1.5), w2 = waves(2,.35,.6,1.5);
  const flow = p => { const d = axis.clone().cross(p.clone().sub(cen)); if (d.length() < .05) d.set(1,0,0); d.normalize(); d.x += w1(p.y,p.z)*.6; d.y += w2(p.x,p.z)*.7; return d.normalize(); };
  const kinds = [
    {h:.36,w:.2,tail:.8,fin:.7},   // slim
    {h:.62,w:.24,tail:.7,fin:.9},  // round
    {h:.95,w:.16,tail:.6,fin:1.5}, // angel fish
  ];
  const fish = (c, L, k, main, second, style) => {
    const d = flow(c), up = Y.clone().addScaledVector(d, -d.y).normalize(), side = d.clone().cross(up), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, up, side));
    const at = (x,y,z) => V(x,y,z).multiplyScalar(L).applyQuaternion(q).add(c), big = L > .3, n = style, belly = main.clone().lerp(WHITE,.55);
    const col = (x, y) => n===1 && Math.sin(x*11) > .25 ? second : n===2 && y > .15 ? second : n===3 && x > .45 ? second : y < -.35 ? belly : main;
    ball(B, c, [L, L*k.h, L*k.w], (x,y,z) => col(x,y), big ? 28 : L > .14 ? 16 : 10, big ? 16 : L > .14 ? 9 : 6, q);
    const fin = (pts, cc) => { const t = .02; loft(B, pts.map(([x,y]) => at(x,y,-t)), pts.map(([x,y]) => at(x,y,t)), cc); };
    const T = k.tail, f = k.fin, fc = n===0 ? main.clone().offsetHSL(.04,0,-.1) : second;
    fin([[-.85,0],[-1.45,T*.62],[-1.22,0]], fc); fin([[-.85,0],[-1.45,-T*.62],[-1.22,0]], fc);
    fin([[.35,k.h*.85],[-.35,k.h*.85+f*.34],[-.55,k.h*.72]], fc); fin([[.05,-k.h*.9],[-.4,-k.h*.8-f*.3],[-.5,-k.h*.7]], fc);
    for (const s of [1,-1]){
      loft(B, [at(.2,-.05,s*k.w*.9), at(-.12,-.2,s*(k.w+.24)), at(-.02,.02,s*(k.w+.16))], [at(.2,-.08,s*k.w*.9), at(-.12,-.23,s*(k.w+.24)), at(-.02,-.01,s*(k.w+.16))], fc);
      const e = at(.66, k.h*.18, s*k.w*.7); ball(B, e, L*.085, WHITE, 8, 6); ball(B, e.clone().addScaledVector(side, s*L*.05).addScaledVector(d, L*.02), L*.052, BLACK, 7, 5);
    }
  };
  const inside = r => V(rnd(-1,1), rnd(-1,1), rnd(-1,1)).multiplyScalar(CR - r*.75), look = () => { const h = Math.random(); return [hsl(h,rnd(.7,.95),rnd(.45,.58)), pick([hsl(h+rnd(.3,.6),.85,.55), hsl(h+.1,.9,.6), WHITE, C(.1,.1,.18)]), Math.random()*4|0, pick(kinds)]; };
  const giants = scatter(24, .7, .17, inside, [], 220); giants.forEach(({p,r}) => { const [m,s,st,k] = look(); fish(p, r*.82, k, m, s, st); });
  const taken = giants.map(o => ({p:o.p, r:o.r*.62}));
  for (let g=0;g<11;g++){                                               // shoals: same species, same size, swimming together
    const [m,s,st,k] = look(), L = rnd(.06,.13), home = inside(.3), R = rnd(.45,.8), n = 16 + (Math.random()*20|0);
    const sh = scatter(n, L*1.05, L*.95, () => { const p = home.clone().add(V(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).multiplyScalar(R)); return Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)) > CR-.06 ? null : p; }, taken, 25);
    sh.forEach(o => { fish(o.p, L*rnd(.85,1.1), k, m, s, st); taken.push(o); });
  }
  for (let i=0;i<90;i++) ball(B, V(rnd(-CR,CR),rnd(-CR,CR),rnd(-CR,CR)), rnd(.012,.045), C(.8,.93,1), 7, 5);     // bubbles
  return [B.cut(), beadMat];
}

// ---------- Town: a river with bridges, streets, houses, towers of many shapes, a park, balloons above ----------
export function generateTown(){
  const B = meshBuilder(), y0 = -CR, f = -CR+.16, lit = C(1,.88,.45), night = C(.16,.24,.38), roofs = [C(.72,.24,.16), C(.85,.45,.2), C(.3,.35,.5), C(.25,.5,.42)];
  const walls = () => pick([hsl(.1,.75,.78), hsl(.03,.65,.7), hsl(.55,.45,.7), hsl(.14,.8,.72), hsl(.35,.3,.7), hsl(.95,.45,.76), C(.93,.9,.84), hsl(.02,.5,.48)]);
  const rx = rnd(-.55,.55), rw = .24, amp = rnd(.1,.22), rp = rnd(0,TAU), river = z => rx + amp*Math.sin(z*1.5+rp);
  terrain(B, 24, (x, z) => Math.abs(x-river(z)) < rw ? y0+.07 : f, (x, z) => { const d = Math.abs(x-river(z)); return d < rw ? hsl(.56,.7,rnd(.42,.52)) : d < rw+.1 ? C(.78,.74,.66) : C(.33,.34,.38).multiplyScalar(rnd(.95,1.05)); }, y0);
  for (const z of [rnd(-1.1,-.6), rnd(.5,1.1)]){ const c = river(z), w = rw+.16; for (let i=0;i<9;i++){ const t0 = i/9*2-1, t1 = (i+1)/9*2-1, h = t => f+.02+.17*(1-t*t); loft(B, [V(c+t0*w,h(t0)-.05,z-.1),V(c+t0*w,h(t0)-.05,z+.1),V(c+t0*w,h(t0)+.03,z+.1),V(c+t0*w,h(t0)+.03,z-.1)], [V(c+t1*w,h(t1)-.05,z-.1),V(c+t1*w,h(t1)-.05,z+.1),V(c+t1*w,h(t1)+.03,z+.1),V(c+t1*w,h(t1)+.03,z-.1)], C(.8,.5,.34));
      for (const s of [-1,1]) box(B, c+(t0+t1)/2*w, h((t0+t1)/2)+.07, z+s*.09, .02, .09, .02, C(.9,.88,.8)); } }
  for (let i=0;i<3;i++){ const z = rnd(-1.4,1.4), x = river(z); loft(B, [V(x-.05,y0+.08,z-.12),V(x+.05,y0+.08,z-.12),V(x+.04,y0+.08,z+.1),V(x,y0+.08,z+.17),V(x-.04,y0+.08,z+.1)], [V(x-.07,y0+.14,z-.13),V(x+.07,y0+.14,z-.13),V(x+.06,y0+.14,z+.11),V(x,y0+.14,z+.21),V(x-.06,y0+.14,z+.11)], pick([C(.85,.2,.2),C(.95,.95,.95),C(.2,.4,.8)])); box(B, x, y0+.18, z-.04, .07, .08, .1, C(.95,.93,.88)); }
  // lots: both banks are split at random again and again, so there are wide and narrow plots
  const lots = [], split = (x0,z0,x1,z1,d) => { const w = x1-x0, l = z1-z0; if (d === 0 || (Math.max(w,l) < .62) || (d < 3 && Math.random() < .16 && Math.max(w,l) < 1)){ lots.push([x0,z0,x1,z1]); return; }
    const t = rnd(.35,.65), g = d > 2 ? .07 : .035; if (w > l){ const m = x0+w*t; split(x0,z0,m-g,z1,d-1); split(m+g,z0,x1,z1,d-1); } else { const m = z0+l*t; split(x0,z0,x1,m-g,d-1); split(x0,m+g,x1,z1,d-1); } };
  const bank = rw+amp+.12; if (rx-bank > -CR+.25) split(-CR+.05,-CR+.05,rx-bank,CR-.05,4); if (rx+bank < CR-.25) split(rx+bank,-CR+.05,CR-.05,CR-.05,4);
  const windows = (x, z, w, d, yb, yt) => { const st = .15; for (let y=yb+.1;y<yt-.06;y+=st) for (const s of [1,-1]){
      const nx = Math.max(1,Math.floor(w/.13)), nz = Math.max(1,Math.floor(d/.13));
      for (let a=0;a<nx;a++) box(B, x-w/2+(a+.5)*w/nx, y, z+s*d/2, .06, .08, .012, Math.random()<.5 ? lit : night);
      for (let a=0;a<nz;a++) box(B, x+s*w/2, y, z-d/2+(a+.5)*d/nz, .012, .08, .06, Math.random()<.5 ? lit : night); } };
  const order = lots.map((l,i) => i).sort((a,b) => (lots[b][2]-lots[b][0])*(lots[b][3]-lots[b][1]) - (lots[a][2]-lots[a][0])*(lots[a][3]-lots[a][1])), shapes = ['step','round','glass','clock','pyramid'].sort(() => Math.random()-.5);
  order.forEach((li, n) => { const [x0,z0,x1,z1] = lots[li], x = (x0+x1)/2, z = (z0+z1)/2, w = x1-x0-.05, d = z1-z0-.05, m = Math.min(w,d);
    if (n === 0 || (n > 6 && Math.random() < .12)){                      // park
      box(B, x, f+.02, z, w, .05, d, hsl(.29,.55,.4)); for (let i=0;i<Math.ceil(w*d*16);i++) leafTree(B, x+rnd(-.42,.42)*w, f+.04, z+rnd(-.42,.42)*d, rnd(.22,.6), () => hsl(rnd(.22,.36),.6,rnd(.32,.45)), C(.4,.27,.16));
      ball(B, V(x,f+.05,z), [m*.2,.02,m*.2], hsl(.55,.7,.6)); return; }
    if (n < 6 && m > .22){ const kind = shapes[n-1], H = rnd(1.5,2.75), s = m*.9; let y = f;                      // the landmarks
      if (kind === 'step'){ const c = walls(); [1,.76,.54,.3].forEach((k,i) => { const h = H*[.42,.27,.2,.11][i]; box(B, x, y+h/2, z, s*k, h, s*k, c.clone().offsetHSL(0,0,i*.03)); windows(x, z, s*k, s*k, y, y+h); y += h; }); cone(B, x, y+.15, z, .03, .3, C(.85,.2,.2)); }
      else if (kind === 'round'){ const c = hsl(rnd(.5,.62),.5,.62); for (let i=0;i*.12<H;i++){ cyl(B, x, f+i*.12+.045, z, s/2, .09, c, 18); cyl(B, x, f+i*.12+.105, z, s/2*.93, .03, i%3 ? night : lit, 18); y = f+i*.12+.12; } ball(B, V(x,y,z), [s*.46,s*.3,s*.46], hsl(.12,.8,.6), 16, 10); }
      else if (kind === 'glass'){ const N = Math.round(H/.1), tw = rnd(.6,1.4)*(Math.random()<.5?-1:1); for (let i=0;i<N;i++) box(B, x, f+(i+.5)*H/N, z, s*.72, H/N*.94, s*.72, hsl(.52+i/N*.16,.6,.5+.12*(i%2)), rot(Y, tw*i/N)); }
      else if (kind === 'clock'){ const c = hsl(.05,.5,.52); box(B, x, f+H*.4, z, s*.55, H*.8, s*.55, c); box(B, x, f+H*.86, z, s*.68, H*.12, s*.68, C(.93,.88,.76)); B.add(cylTpl(4,false), V(x,f+H*.92+s*.4,z), rot(Y,Math.PI/4), [s*.5,s*.8,s*.5], C(.25,.5,.42), [1,0]);
        for (const [q,dx,dz] of [[rot(X,Math.PI/2),0,1],[rot(X,Math.PI/2),0,-1],[rot(Z,Math.PI/2),1,0],[rot(Z,Math.PI/2),-1,0]]){ B.add(cylTpl(16,false), V(x+dx*s*.34,f+H*.86,z+dz*s*.34), q, [H*.05,.02,H*.05], WHITE); box(B, x+dx*s*.36, f+H*.875, z+dz*s*.36, .015, H*.04, .015, BLACK); } windows(x, z, s*.55, s*.55, f, f+H*.76); }
      else { const c = C(.9,.86,.78), h = H*.7; box(B, x, f+h/2, z, s*.8, h, s*.8, c); windows(x, z, s*.8, s*.8, f, f+h); B.add(cylTpl(4,false), V(x,f+h+H*.17,z), rot(Y,Math.PI/4), [s*.56,H*.34,s*.56], hsl(.13,.85,.55), [1,0]); }
      return; }
    const H = m > .45 && Math.random() < .4 ? rnd(.7,1.25) : rnd(.24,.7), c = walls(); box(B, x, f+H/2, z, w, H, d, c); windows(x, z, w, d, f, f+H);     // houses
    if (Math.random() < .75){ const rh = m*rnd(.4,.75), o = .02, rc = pick(roofs).clone().multiplyScalar(rnd(.85,1.1)), t = f+H, tri = w > d
        ? e => [V(e,t,z-d/2-o),V(e,t,z+d/2+o),V(e,t+rh,z)] : e => [V(x-w/2-o,t,e),V(x+w/2+o,t,e),V(x,t+rh,e)];
      w > d ? loft(B, tri(x-w/2-o), tri(x+w/2+o), rc) : loft(B, tri(z-d/2-o), tri(z+d/2+o), rc); box(B, x+w*.22, t+rh*.6, z+d*.2, .05, rh*.8, .05, C(.6,.3,.22)); }
    else { box(B, x, f+H+.02, z, w+.03, .04, d+.03, C(.5,.5,.55)); box(B, x+w*.15, f+H+.08, z, w*.3, .1, d*.3, C(.6,.6,.64)); if (Math.random() < .5) box(B, x-w*.2, f+H+.05, z, w*.3, .05, d*.7, hsl(.3,.55,.4)); }
  });
  for (let i=0;i<22;i++){ const l = pick(lots), v = Math.random()<.5, x = v ? pick([l[0]-.05,l[2]+.05]) : rnd(l[0],l[2]), z = v ? rnd(l[1],l[3]) : pick([l[1]-.05,l[3]+.05]); if (Math.abs(x-river(z)) < rw+.06) continue; box(B, x, f+.035, z, v?.05:.11, .04, v?.11:.05, hsl(Math.random(),.85,.5)); box(B, x, f+.065, z, v?.042:.055, .03, v?.055:.042, C(.7,.85,.95)); }
  const hot = scatter(5, .33, .13, r => V(rnd(-1,1)*(CR-r), rnd(.15,CR-r*1.2), rnd(-1,1)*(CR-r)));                 // hot-air balloons
  hot.forEach(({p,r}) => { const h = Math.random(), a = hsl(h,.85,.55), b = pick([WHITE, hsl(h+.15,.9,.6), hsl(h+.5,.8,.55)]); ball(B, p, [r*.8,r*.92,r*.8], (x,y,z) => Math.floor((Math.atan2(z,x)/TAU+.5)*12-.01)%2 ? a : b, 24, 12); cone(B, p.x, p.y-r*.82, p.z, r*.52, r*.5, b, 12, rot(X,Math.PI)); box(B, p.x, p.y-r*1.25, p.z, r*.24, r*.18, r*.24, C(.55,.36,.18)); for (const [i,k] of [[1,1],[1,-1],[-1,1],[-1,-1]]) rod(B, cylTpl(4,false), V(p.x+i*r*.1,p.y-r*1.18,p.z+k*r*.1), V(p.x+i*r*.2,p.y-r*.75,p.z+k*r*.2), .006, BLACK); });
  for (let i=0;i<6;i++) cloud(B, V(rnd(-1.4,1.4), rnd(.75,CR-.1), rnd(-1.4,1.4)), rnd(.1,.26));
  for (let i=0;i<9;i++) bird(B, V(rnd(-1.4,1.4), rnd(-.3,1.4), rnd(-1.4,1.4)), rnd(.07,.13), rnd(0,TAU), WHITE);
  fillSky(B);
  return [B.cut(), legoMat];
}

// ---------- Castle: on a rock above a moat, towers of all sizes, a village at its foot and a dragon circling the keep ----------
export function generateCastle(){
  const B = meshBuilder(), y0 = -CR, w = waves(3,.05,1,3), hx = rnd(-.25,.25), hz = rnd(-.3,.1), top = y0+rnd(.75,1), RH = .82;
  const ground = (x, z) => { const d = Math.hypot(x-hx, z-hz), t = Math.min(1, Math.max(0, (1.28-d)/(1.28-RH))); const s = t*t*(3-2*t); return y0+.24+w(x,z)*(1-s) + (top-y0-.24)*s - .2*Math.exp(-Math.pow((d-1.36)*7,2)); };
  const dist = (x, z) => Math.hypot(x-hx, z-hz);
  terrain(B, 24, ground, (x, z, h) => { const d = dist(x,z); return Math.abs(d-1.36) < .1 ? hsl(.56,.7,rnd(.42,.52)) : d < RH-.02 ? C(.66,.6,.46).multiplyScalar(rnd(.93,1.05)) : d < 1.2 ? (Math.random() < .3 ? hsl(.28,.45,.33) : hsl(.08,.12,rnd(.4,.56))) : hsl(.28+rnd(-.02,.02),.55,rnd(.32,.42)); }, y0, C(.4,.33,.27));
  const st = hsl(rnd(.07,.12),rnd(.12,.3),.7), rc = pick([hsl(.0,.65,.42), hsl(.6,.55,.42), hsl(.45,.45,.35), hsl(.78,.4,.42)]), flag = hsl(Math.random(),.9,.55), stone = () => st.clone().offsetHSL(0,0,rnd(-.04,.04)), win = C(1,.82,.4);
  const tower = (x, z, r, h, y = top-.1) => { const seg = r > .16 ? 16 : 12, n = Math.max(2,Math.round(h/.22)); for (let i=0;i<n;i++) cyl(B, x, y+(i+.5)*h/n, z, r*(1-.012*i), h/n, stone(), seg); const t = y+h; cyl(B, x, t+.035, z, r*1.2, .07, stone(), seg); const m = Math.max(6,Math.round(r*46)); for (let i=0;i<m;i++){ const a = i/m*TAU; box(B, x+Math.cos(a)*r*1.1, t+.1, z+Math.sin(a)*r*1.1, .04, .07, .04, stone(), rot(Y,-a)); }
    const rh = Math.min(CR-.12-t, r*rnd(2.4,3.4)); if (rh > .1){ cone(B, x, t+.07+rh/2, z, r*1.05, rh, rc.clone().offsetHSL(0,0,rnd(-.03,.05)), seg); const p = t+.07+rh; rod(B, cylTpl(5,false), V(x,p-.05,z), V(x,p+.14,z), .008, BLACK); loft(B, [V(x,p+.14,z),V(x,p+.06,z),V(x+.15,p+.1,z+.02)], [V(x,p+.14,z+.006),V(x,p+.06,z+.006),V(x+.15,p+.1,z+.026)], flag); }
    for (let i=0;i<Math.round(h/.3);i++){ const a = rnd(0,TAU); box(B, x+Math.cos(a)*r, y+.2+i*.3, z+Math.sin(a)*r, .03, .1, .045, win, rot(Y,-a)); } };
  const NW = 6 + (Math.random()*3|0), a0 = Math.PI/2 - Math.PI/NW, R = RH*.82, corner = Array.from({length:NW}, (_, i) => { const a = a0+i/NW*TAU; return [hx+Math.cos(a)*R, hz+Math.sin(a)*R]; });       // ring wall, the gate looks to the front
  corner.forEach(([x,z], i) => { const [x2,z2] = corner[(i+1)%NW], L = Math.hypot(x2-x,z2-z), a = Math.atan2(z2-z,x2-x), wh = .42, q = rot(Y,-a); tower(x, z, rnd(.085,.15), rnd(.55,1.05));
    box(B, (x+x2)/2, top-.1+wh/2, (z+z2)/2, L, wh, .09, stone(), q); const n = Math.floor(L/.09); for (let k=0;k<n;k+=2){ const t = (k+.5)/n; box(B, x+(x2-x)*t, top-.1+wh+.03, z+(z2-z)*t, .055, .07, .1, stone(), q); }
    if (i === 0){ const gx = (x+x2)/2, gz = (z+z2)/2; box(B, gx, top+.16, gz, .34, .62, .2, stone()); box(B, gx, top+.05, gz+.1, .18, .3, .03, C(.35,.22,.12)); B.add(cylTpl(14,false), V(gx,top+.2,gz+.1), rot(X,Math.PI/2), [.09,.03,.09], C(.35,.22,.12)); const g2 = hz+1.42; for (let k=0;k<8;k++){ const f = t => V(gx, top-.09+(y0+.3-top)*t, gz+.1+(g2-gz)*t), p = f(k/8), n = f((k+1)/8); loft(B, [V(p.x-.09,p.y-.03,p.z),V(p.x+.09,p.y-.03,p.z),V(p.x+.09,p.y+.02,p.z),V(p.x-.09,p.y+.02,p.z)], [V(n.x-.09,n.y-.03,n.z),V(n.x+.09,n.y-.03,n.z),V(n.x+.09,n.y+.02,n.z),V(n.x-.09,n.y+.02,n.z)], C(.5,.34,.2).multiplyScalar(k%2?1:.85)); } } });
  const KH = rnd(1.25,1.5), kx = hx+rnd(-.08,.08), kz = hz-.12; box(B, kx, top+.4, kz, .56, 1, .46, stone()); for (const s of [-1,1]) for (let i=0;i<3;i++) for (let j=0;j<3;j++) box(B, kx-.18+i*.18, top+.2+j*.24, kz+s*.23, .06, .11, .02, win);
  { const t = top+.9, rh = .3, tri = e => [V(e,t,kz-.26),V(e,t,kz+.26),V(e,t+rh,kz)]; loft(B, tri(kx-.31), tri(kx+.31), rc); }
  tower(kx, kz, .17, KH); for (const [i,k,r,h] of [[-1,1,.1,rnd(.95,1.3)],[1,1,.08,rnd(.8,1.2)],[1,-1,.12,rnd(1,1.4)],[-1,-1,.07,rnd(1,1.45)]]) tower(kx+i*.29, kz+k*.24, r, h);
  scatter(26, .16, .07, r => { const x = rnd(-CR+.1,CR-.1), z = rnd(-CR+.1,CR-.1), d = dist(x,z); return d < 1.5 || (Math.abs(x-hx) < .2 && z > hz) ? null : V(x,0,z); }).forEach(({p,r}, i) => { const y = ground(p.x,p.z)-.02;      // village and wood
    if (i%2 || r < .09) return Math.random() < .5 ? pineTree(B, p.x, y, p.z, rnd(.3,.85), hsl(rnd(.33,.42),.5,.27), C(.35,.22,.12)) : leafTree(B, p.x, y, p.z, rnd(.3,.7), () => hsl(rnd(.2,.34),.55,rnd(.32,.45)), C(.4,.27,.16));
    const s = r*1.1, h = s*rnd(.7,1.1); box(B, p.x, y+h/2, p.z, s*1.3, h, s, C(.93,.87,.74)); const tri = e => [V(e,y+h,p.z-s*.6),V(e,y+h,p.z+s*.6),V(e,y+h+s*.75,p.z)]; loft(B, tri(p.x-s*.75), tri(p.x+s*.75), pick([C(.62,.3,.18),C(.75,.6,.3)])); box(B, p.x, y+h*.35, p.z+s*.5, s*.25, h*.6, .015, C(.4,.25,.14)); });
  // the dragon: winds once around the keep
  const dc = hsl(pick([.33,.0,.75,.5]),.7,.42), da = rnd(0,TAU), dir = pick([1,-1]), path = t => { const a = da+dir*t*TAU*1.15, r = .95+.2*Math.sin(t*9); return V(hx*.4+Math.cos(a)*r*1.12, -.12+t*1.15+.16*Math.sin(t*11), Math.sin(a)*r*1.12); }, pts = Array.from({length:40}, (_, i) => path(i/39)), rad = t => .02+.125*Math.pow(Math.sin(Math.PI*Math.min(1,.06+t*.86)),1.4);
  tube(B, pts, rad, t => dc.clone().offsetHSL(0,0,.06*Math.sin(t*60)), 10); for (let i=4;i<38;i++){ const d = pts[i+1].clone().sub(pts[i]).normalize(); B.add(cylTpl(4,false), pts[i].clone().add(V(0,rad(i/39)+.025,0)), rot(Y,-Math.atan2(d.z,d.x)), [.028,.07,.01], hsl(.12,.9,.55), [1,0]); }
  { const h = pts[39], d = h.clone().sub(pts[37]).normalize(), s = d.clone().cross(Y).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, s.clone().cross(d), s)); ball(B, h, [.12,.075,.08], dc, 12, 8, q); ball(B, h.clone().addScaledVector(d,.12), [.09,.045,.05], dc, 10, 7, q);
    for (const k of [-1,1]){ ball(B, h.clone().addScaledVector(s,k*.055).add(V(0,.05,0)), .022, hsl(.14,1,.55), 7, 5); rod(B, cylTpl(6,false), h.clone().addScaledVector(s,k*.04).add(V(0,.05,0)), h.clone().addScaledVector(d,-.14).addScaledVector(s,k*.08).add(V(0,.13,0)), .012, C(.95,.9,.75)); }
    for (let i=0;i<9;i++){ const t = i/8; ball(B, h.clone().addScaledVector(d,.2+t*.4).add(V(rnd(-.05,.05)*t,-t*.08,rnd(-.05,.05)*t)), .025+t*.07, hsl(.13-t*.12,1,.55), 7, 5); }                  // fire
    const m = pts[24], md = pts[25].clone().sub(pts[23]).normalize(), ms = md.clone().cross(Y).normalize(), wc = dc.clone().offsetHSL(.05,0,.14); for (const k of [-1,1]){ const f = (a,b,c) => m.clone().addScaledVector(md,a).addScaledVector(ms,k*b).add(V(0,c,0)), tips = [f(.36,.72,.55), f(.02,.84,.38), f(-.32,.68,.22), f(-.46,.26,.04)], r0 = f(.1,.05,.05); for (let i=0;i<3;i++) loft(B, [r0, tips[i], tips[i+1]], [r0, tips[i], tips[i+1]].map(p => p.clone().add(V(0,-.012,0))), wc); for (const t of tips) rod(B, cylTpl(5,false), r0, t, .012, dc); } }
  for (let i=0;i<8;i++) cloud(B, V(rnd(-1.5,1.5), rnd(.1,CR-.1), pick([-1,1])*rnd(.9,1.5)), rnd(.08,.2));
  for (let i=0;i<10;i++) bird(B, V(rnd(-1.5,1.5), rnd(-.7,1.5), rnd(-1.5,1.5)), rnd(.06,.12), rnd(0,TAU), pick([BLACK, WHITE]));
  fillSky(B);
  return [B.cut(), legoMat];
}

// ---------- Large crystals: quartz druses, hexagonal prisms with pointed tips growing out of a few rocks ----------
export function generateDruse(){
  const B = meshBuilder(), colorAt = makePattern(), n = 9 + (Math.random()*4|0), seeds = scatter(n, .62, .34, r => V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR*.86), [], 200).map(o => o.p);
  const crystal = (p, d, r, L, c) => { const q = to(d).multiply(rot(Y,rnd(0,TAU))), tip = r*rnd(1.3,2.2), k = rnd(.8,1); B.add(cylTpl(6,false), p.clone().addScaledVector(d, L/2), q, [r,L,r], (x,y) => c.clone().multiplyScalar(.7+.35*(y+.5)), [1,k]); B.add(cylTpl(6,false), p.clone().addScaledVector(d, L+tip/2), q, [r*k,tip,r*k], c.clone().lerp(WHITE,.25), [1,0]); };
  for (const s of seeds){
    const base = vivid(colorAt(s)), m = 26 + (Math.random()*16|0), inward = s.clone().multiplyScalar(-.45/CR), rock = hsl(.7,.08,.32);
    for (let i=0;i<5;i++) B.add(icoTpl(), s.clone().add(V(rnd(-.12,.12),rnd(-.12,.12),rnd(-.12,.12))), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0,6),rnd(0,6),0)), [rnd(.12,.24),rnd(.12,.24),rnd(.12,.24)], rock);
    for (let i=0;i<m;i++){ const t = i/m, d = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().add(inward).normalize(), L = 1.25*Math.pow(1-t,1.2)*rnd(.7,1.15)+.12, r = .03+.16*Math.pow(1-t,1.5)*rnd(.6,1.2);
      crystal(s, d, r, L, base.clone().offsetHSL(rnd(-.035,.035), 0, rnd(-.08,.1))); }
  }
  for (let i=0;i<150;i++) crystal(V(rnd(-CR,CR),rnd(-CR,CR),rnd(-CR,CR)), V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), rnd(.012,.035), rnd(.03,.1), vivid(colorAt(V(rnd(-1,1),rnd(-1,1),rnd(-1,1)))));     // splinters
  return [B.cut(.4), gemMat];
}

// ---------- Space: a sun, planets from moon to gas giant, rings, an asteroid belt, comet, rocket and stars ----------
export function generateSpace(){
  const B = meshBuilder(), sunR = rnd(.45,.6), sun = V(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).multiplyScalar(.45), tilt = to(V(rnd(-.5,.5),1,rnd(-.5,.5)));
  const noise = () => { const w = Array.from({length:7}, () => [V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(rnd(2,7)), rnd(0,TAU)]); return (x,y,z) => w.reduce((s,[d,p]) => s+Math.sin(d.x*x+d.y*y+d.z*z+p), 0)/3; };
  { const n = noise(); ball(B, sun, sunR, (x,y,z) => hsl(.085+.045*n(x,y,z), 1, .55+.07*n(z,x,y)), 40, 26); for (let i=0;i<26;i++){ const d = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), h = rnd(.05,.28); B.add(cylTpl(7,false), sun.clone().addScaledVector(d, sunR+h/2-.03), to(d), [rnd(.03,.08),h,rnd(.03,.08)], hsl(rnd(.03,.12),1,.56), [1,0]); } }
  const planet = (p, r) => { const n = noise(), h = Math.random(), a = hsl(h,rnd(.5,.85),.5), b = hsl(h+rnd(.06,.16),rnd(.5,.9),.68), c = hsl(h-.08,.6,.3), kind = r > .26 ? pick(['gas','gas','earth']) : pick(['rock','earth','ice','lava']), q = to(V(rnd(-.5,.5),1,rnd(-.5,.5))), f = {
      gas:(x,y,z) => { const s = Math.sin(y*rnd(12,12.6)+n(x,y,z)*.8); return Math.hypot(x-.7,(y+.3)*1.8,z-.55) < .42 ? hsl(.02,.8,.5) : s > .35 ? b : s < -.45 ? c : a; },
      earth:(x,y,z) => Math.abs(y) > .86 ? WHITE : n(x,y,z) > .12 ? hsl(.28,.5,.38) : hsl(.58,.75,.45), rock:(x,y,z) => a.clone().lerp(C(.55,.5,.46),.6).multiplyScalar(1+.3*n(x*2,y*2,z*2)),
      ice:(x,y,z) => C(.75,.9,1).lerp(hsl(.55,.7,.55), Math.max(0,Math.min(1,.5+n(x,y,z)*.6))), lava:(x,y,z) => Math.abs(n(x,y,z)) < .13 ? hsl(.08,1,.55) : C(.24,.16,.15) }[kind];
    ball(B, p, r, f, r > .2 ? 32 : 18, r > .2 ? 22 : 12, q);
    if (kind === 'gas' && Math.random() < .75) for (const [i,k] of [[1.4,1.62],[1.67,1.95]]){ const cc = pick([b, a.clone().lerp(WHITE,.5)]), N = 40, P = (t, rr, y) => V(Math.cos(t)*rr*r, y, Math.sin(t)*rr*r).applyQuaternion(q).add(p); for (let s=0;s<N;s++){ const t0 = s/N*TAU, t1 = (s+1)/N*TAU; loft(B, [P(t0,i,-.008),P(t0,k,-.008),P(t0,k,.008),P(t0,i,.008)], [P(t1,i,-.008),P(t1,k,-.008),P(t1,k,.008),P(t1,i,.008)], cc); } }
    if (r > .16) for (let m=0;m<(r > .3 ? 3 : 1);m++){ const d = V(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).normalize().multiplyScalar(r*rnd(2.05,2.4)); ball(B, p.clone().add(d), r*rnd(.08,.2), C(.75,.73,.7), 10, 7); } };
  const taken = [{p:sun, r:sunR*1.15}], ps = scatter(30, .5, .06, r => V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR-r*.8), taken, 200); ps.forEach(o => planet(o.p, o.r*.86));
  const all = [...taken, ...ps], free = (p, r) => all.every(o => o.p.distanceTo(p) > o.r+r);
  for (let i=0;i<230;i++){ const a = rnd(0,TAU), R = rnd(1.18,1.5), p = V(Math.cos(a)*R, rnd(-.07,.07), Math.sin(a)*R).applyQuaternion(tilt).add(sun), r = .016+.07*Math.pow(Math.random(),4); if (free(p, r)) B.add(icoTpl(), p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0,6),rnd(0,6),rnd(0,6))), [r*rnd(.7,1.3),r*rnd(.7,1.3),r], hsl(rnd(.05,.1),.2,rnd(.4,.65))); }
  for (let t=0;t<200;t++){ const p = V(rnd(-1.1,1.1),rnd(-1.1,1.1),rnd(-1.1,1.1)), d = V(rnd(-1,1),rnd(.1,1),rnd(-1,1)).normalize(); if (!free(p,.3)) continue;                                            // rocket
    const q = to(d), at = (x,y,z) => V(x,y,z).applyQuaternion(q).add(p), c = cylTpl(14,false), red = C(.88,.2,.18), W = C(.94,.94,.96); B.add(c, at(0,0,0), q, [.085,.34,.085], (x,y) => y > .1 && y < .6 ? W : W, [.9,1]); B.add(c, at(0,.25,0), q, [.085,.16,.085], red, [1,0]); B.add(c, at(0,-.2,0), q, [.06,.06,.06], C(.3,.3,.34), [1.2,.8]);
    for (let k=0;k<3;k++){ const a = k/3*TAU, f = (r,y,s) => at(Math.cos(a)*r-Math.sin(a)*s, y, Math.sin(a)*r+Math.cos(a)*s); loft(B, [f(.07,.0,-.012),f(.17,-.22,-.012),f(.07,-.17,-.012)], [f(.07,.0,.012),f(.17,-.22,.012),f(.07,-.17,.012)], red); }
    B.add(sphereTpl(12,8), at(0,.08,.08), q, [.035,.035,.02], hsl(.55,.8,.6)); [[.06,.22,.12],[.04,.14,.05]].forEach(([r,h,u]) => B.add(c, at(0,-.23-h/2,0), q, [r,h,r], hsl(u,1,.55), [0,1])); for (let k=0;k<7;k++) ball(B, at(rnd(-.03,.03)*k,-.48-k*.07,rnd(-.03,.03)*k), .03+k*.008, C(.85,.85,.88), 8, 6); break; }
  { const p = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(1.35), d = p.clone().sub(sun).normalize().cross(V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize()).normalize(); if (d.dot(p) > 0) d.negate(); ball(B, p, .07, C(.85,.95,1), 12, 8); for (let i=1;i<46;i++){ const t = i/45, s = p.clone().addScaledVector(d, t*1.3).add(V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(.09*t)); if (free(s, .01)) ball(B, s, .05*(1-t)+.008, hsl(.53+t*.1,.9,.75-.2*t), 7, 5); } }       // comet
  for (let i=0;i<420;i++){ const p = V(rnd(-CR,CR),rnd(-CR,CR),rnd(-CR,CR)), r = .01+.035*Math.pow(Math.random(),3); if (free(p,.02)) B.add(octaTpl(), p, QI, [r,r,r], pick([WHITE, hsl(.14,.9,.8), hsl(.58,.9,.82), hsl(.02,.9,.78)])); }
  return [B.cut(), planetMat];
}

// ---------- Octopus: one big animal whose eight arms curl through the whole cube, with fish, bubbles and a reef below ----------
export function generateOctopus(){
  const B = meshBuilder(), h = pick([.02,.06,.55,.78,.9,.45]), main = hsl(h,.75,.5), spot = hsl(h+.06,.85,.66), pale = hsl(h+.03,.6,.8), c = V(rnd(-.15,.15),.35,rnd(-.15,.15)), lean = rnd(-.25,.25), w = waves(3,.06,1,3);
  const skin = (x,y,z) => Math.sin(x*9+Math.sin(z*7)*1.4)*Math.sin(y*8+x*3)*Math.sin(z*9+1) > .3 ? spot : y < -.6 ? pale : main;
  ball(B, c.clone().add(V(lean*.8,.55,-.18)), [.5,.64,.5], skin, 40, 26, rot(X,-.3)); ball(B, c, [.4,.36,.4], main, 24, 16);
  const front = Math.PI/4;                                                 // looks towards the viewer
  for (const s of [-1,1]){ const a = front+s*.55, d = V(Math.cos(a),0,Math.sin(a)), e = c.clone().addScaledVector(d,.34).add(V(0,.16,0)); ball(B, e, .135, main, 16, 11); ball(B, e.clone().addScaledVector(d,.045).add(V(0,.02,0)), .11, hsl(.13,.95,.62), 16, 11); B.add(sphereTpl(12,8), e.clone().addScaledVector(d,.135).add(V(0,.02,0)), rot(Y,-a), [.025,.026,.065], BLACK); ball(B, e.clone().addScaledVector(d,.15).add(V(.01,.045,0)), .014, WHITE, 6, 4); }
  for (let i=0;i<8;i++){
    const a = (i+.5)/8*TAU+rnd(-.12,.12), reach = rnd(1.05,1.45), ph = rnd(0,TAU), yEnd = i%2 ? rnd(.1,1.2) : rnd(-1.15,-.5), turns = rnd(1,1.7)*(Math.random()<.5?-1:1), N = 46, pts = [], cr = rnd(.2,.32);
    const hub = V(c.x+Math.cos(a)*reach, yEnd, c.z+Math.sin(a)*reach), lim = v => Math.max(-CR+.08, Math.min(CR-.08, v)); hub.x = Math.max(-CR+cr+.08, Math.min(CR-cr-.08, hub.x)); hub.z = Math.max(-CR+cr+.08, Math.min(CR-cr-.08, hub.z));
    const start = c.clone().add(V(Math.cos(a)*.24,-.16,Math.sin(a)*.24)), ent = V(-Math.cos(a)*cr, 0, -Math.sin(a)*cr), p1 = start.clone().add(V(Math.cos(a)*.4,-.75,Math.sin(a)*.4)), p2 = hub.clone().add(ent).add(V(0,(turns>0?-1:1)*.42,0));
    const cv = new THREE.CubicBezierCurve3(start, p1, p2, hub.clone().add(ent));
    for (let k=0;k<=N;k++){ const t = k/N; let p; if (t < .6) p = cv.getPoint(t/.6); else { const u = (t-.6)/.4, r = cr*(1-u*.8), g = Math.PI + (-1)*turns*u*TAU; p = hub.clone().add(V(Math.cos(a)*Math.cos(g)*r, Math.sin(g)*r, Math.sin(a)*Math.cos(g)*r)); p.x += -Math.sin(a)*u*.1; p.z += Math.cos(a)*u*.1; } p.x = lim(p.x+.03*Math.sin(t*9+ph)*(t<.6?1:0)); p.y = lim(p.y); p.z = lim(p.z); pts.push(p); }
    const rad = t => .135*Math.pow(1-t,.85)+.016; tube(B, pts, rad, t => Math.sin(t*46+ph) > .55 ? spot : main, 10);
    for (let k=3;k<N-3;k++){ const d = pts[k+1].clone().sub(pts[k]).normalize(), side = V(-Math.sin(a),0,Math.cos(a)), under = d.clone().cross(side).normalize(); if (k < N*.6 ? under.y > 0 : under.dot(hub.clone().sub(pts[k])) < 0) under.negate(); const r = rad(k/N); for (const s of [-1,1]) ball(B, pts[k].clone().addScaledVector(under, r*.86).addScaledVector(side, s*r*.42), r*.3, pale, 7, 5); }
  }
  terrain(B, 16, (x,z) => -CR+.2+w(x,z), () => hsl(.11,.5,rnd(.6,.7)), -CR);
  for (let i=0;i<22;i++){ const x = rnd(-CR+.1,CR-.1), z = rnd(-CR+.1,CR-.1), y = -CR+.18+w(x,z), u = Math.random(), hh = Math.random(); if (u < .4) for (let k=0;k<5;k++){ const H = rnd(.15,.6), a = rnd(0,TAU); tube(B, [0,1,2,3,4].map(t => V(x+Math.sin(t*1.4+a)*.04+k*.03-.06, y+H*t/4, z+Math.cos(t*1.2+a)*.04)), t => .018*(1.1-t), () => hsl(.33+hh*.1,.6,.36), 5); } else if (u < .7) ball(B, V(x,y,z), [rnd(.06,.2),rnd(.05,.14),rnd(.06,.2)], hsl(.6,.1,rnd(.4,.55)), 9, 6); else for (let k=0;k<7;k++){ const d = V(rnd(-1,1),rnd(.6,1.6),rnd(-1,1)).normalize(), L = rnd(.1,.3); rod(B, cylTpl(6,false), V(x,y,z), V(x,y,z).addScaledVector(d,L), .022, hsl(hh,.8,.6)); ball(B, V(x,y,z).addScaledVector(d,L), .034, hsl(hh,.8,.72), 7, 5); } }
  for (let g=0;g<4;g++){ const o = V(rnd(-1.2,1.2),rnd(-.6,1.3),rnd(-1.2,1.2)), a = rnd(0,TAU), col = hsl(Math.random(),.9,.58), q = rot(Y,-a); for (let i=0;i<9;i++){ const p = o.clone().add(V(rnd(-.35,.35),rnd(-.25,.25),rnd(-.35,.35))), L = rnd(.05,.085); ball(B, p, [L,L*.5,L*.25], col, 8, 6, q); const f = (x,y,z) => V(x,y,z).multiplyScalar(L).applyQuaternion(q).add(p); loft(B, [f(-.85,0,-.05),f(-1.5,.5,-.05),f(-1.5,-.5,-.05)], [f(-.85,0,.05),f(-1.5,.5,.05),f(-1.5,-.5,.05)], col); } }
  for (let i=0;i<110;i++) ball(B, V(rnd(-CR,CR),rnd(-1.2,CR),rnd(-CR,CR)), .01+.04*Math.pow(Math.random(),3), C(.82,.94,1), 7, 5);
  return [B.cut(), beadMat];
}

// ---------- Sailing ship on rough sea, dolphins, gulls and clouds ----------
export function generateShip(){
  const B = meshBuilder(), w = waves(4,.075,1.4,3.6), sea = -CR+.78, storm = Math.random() < .35, ang = pick([.15,1.1,2.4,3.6])+rnd(-.2,.2), roll = rnd(-.1,.1), q = rot(Y,-ang+Math.PI/2).multiply(rot(X,roll)), o = V(0,sea-.06,0), at = (x,y,z) => V(x,y,z).applyQuaternion(q).add(o);
  terrain(B, 26, (x,z) => sea+w(x,z), (x,z,h) => { const t = (h-sea)/.2; return t > .85 ? C(.88,.95,.98) : hsl(.54+rnd(-.01,.02), .75, .4+.13*t+rnd(-.03,.03)); }, -CR, hsl(.6,.85,.2));
  const wood = pick([C(.48,.28,.14),C(.4,.22,.12),C(.3,.2,.16)]), stripe = pick([C(.85,.68,.25),C(.75,.2,.16),C(.92,.9,.82)]), sailC = storm ? C(.8,.76,.68) : pick([C(.97,.94,.85),C(.97,.94,.85),C(.86,.26,.2),C(.25,.3,.42)]), S = 15, HL = 1.18;
  const wid = t => .36*Math.pow(Math.max(0,1-Math.pow(Math.abs(t*1.02+(t>0?0:-.0)), t>0?2.6:5)),.6)+.012, deck = t => .26+.13*t*t+(t<-.55?.14:0)+(t>.7?.06:0), keel = t => -.24+.2*Math.pow(Math.max(0,t),4);
  const ring = (t, u0, u1) => { const f = u => { const y = keel(t)+(deck(t)-keel(t))*u, b = wid(t)*Math.pow(u,.42); return [y,b]; }, [ya,ba] = f(u0), [yb,bb] = f(u1), x = t*HL; return [at(x,ya,-ba),at(x,ya,ba),at(x,yb,bb),at(x,yb,-bb)]; };
  for (let i=0;i<S*2;i++){ const t0 = i/S-1, t1 = (i+1)/S-1; [[.02,.3],[.3,.55],[.55,.72],[.72,.8],[.8,1]].forEach(([a,b],k) => loft(B, ring(t0,a,b), ring(t1,a,b), k===3 ? stripe : wood.clone().offsetHSL(0,0,(k%2)*.035+rnd(-.012,.012)))); if (i > 2 && i < S*2-4 && i%3===0) for (const s of [-1,1]){ const t = (t0+t1)/2; box(B, ...at(t*HL,keel(t)+(deck(t)-keel(t))*.63,s*wid(t)*.835).toArray(), .055, .055, .05, BLACK, q); } if (i > 0 && i < S*2-1) for (const s of [-1,1]) box(B, ...at((t0+t1)/2*HL,deck(t0)+.04,s*wid(t0)*.95).toArray(), .02, .08, .02, stripe, q); }
  box(B, ...at(-.95,.5,0).toArray(), .34, .16, .5, wood.clone().offsetHSL(0,0,.08), q); for (const z of [-.15,0,.15]) box(B, ...at(-1.125,.5,z).toArray(), .02, .08, .08, C(1,.85,.4), q);
  const spar = C(.55,.36,.19), pole = (a, b, r) => rod(B, cylTpl(7,false), a, b, r, spar); pole(at(HL*.9,.36,0), at(HL*1.42,.68,0), .025);
  const maxY = CR-.06-o.y, masts = [[.62,.86,.82],[.02,1,1],[-.62,.74,.7]];
  masts.forEach(([x,hh,ws], mi) => { const H = maxY*hh; pole(at(x,.1,0), at(x,H,0), .028); cyl(B, ...at(x,H*.76,0).toArray(), .07, .06, wood, 10); const n = 3, yb = .56, span = H*.93-yb;
    for (let s=0;s<n;s++){ const y0 = yb+span*[0,.42,.76][s], y1 = yb+span*[.39,.73,1][s], b0 = .52*ws*[1,.84,.62][s], b1 = .52*ws*[.86,.66,.44][s], K = 6, full = .17*ws; pole(at(x+.03,y1,-b1-.05), at(x+.03,y1,b1+.05), .014);
      if (storm && s===2) continue;
      for (let a=0;a<4;a++) for (let k=0;k<K;k++){ const P = (u, v, th) => { const b = b0+(b1-b0)*v, z = (u*2-1)*b; return at(x+.04+full*Math.sin(Math.PI*Math.min(1,.12+v*.88))*(1-Math.pow(u*2-1,2)*.75)+th, y0+(y1-y0)*v+.03*Math.pow(u*2-1,2)*(1-v), z); }, u0 = k/K, u1 = (k+1)/K, v0 = a/4, v1 = (a+1)/4; loft(B, [P(u0,v0,0),P(u1,v0,0),P(u1,v1,0),P(u0,v1,0)], [P(u0,v0,.014),P(u1,v0,.014),P(u1,v1,.014),P(u0,v1,.014)], sailC.clone().multiplyScalar(a%2 ? 1 : .95)); }
    }
    const fy = H, fc = hsl(Math.random(),.85,.5); loft(B, [at(x,fy,0),at(x,fy-.11,0),at(x+.26,fy-.07,.03)], [at(x,fy,.01),at(x,fy-.11,.01),at(x+.26,fy-.07,.04)], fc);
    for (const s of [-1,1]) for (const d of [-.12,0,.12]) rod(B, cylTpl(4,false), at(x+d,.36,s*.33), at(x,H*.74,s*.03), .006, C(.25,.2,.16)); });
  rod(B, cylTpl(4,false), at(HL*1.4,.67,0), at(.62,maxY*.84,0), .007, C(.25,.2,.16)); for (const k of [0,1]) { const a = at(HL*(1.36-k*.22),.68-k*.09,0), b = at(.72,maxY*(.72-k*.16),0), c = at(.76,.5,.04); loft(B, [a,b,c], [a,b,c].map(p => p.clone().add(at(0,0,.012).sub(o))), sailC); }
  for (let i=0;i<12;i++){ const p = at(HL*rnd(.85,1.05), 0, rnd(-.25,.25)); ball(B, V(p.x, sea+w(p.x,p.z)+rnd(0,.1), p.z), rnd(.03,.1), WHITE, 7, 5); }               // bow wave
  for (let i=0;i<4;i++){ const a = rnd(0,TAU), p = V(Math.cos(a),0,Math.sin(a)).multiplyScalar(rnd(1.15,1.4)), b = rnd(0,TAU), R = rnd(.2,.32), y = sea+w(p.x,p.z)-.06, pts = Array.from({length:13}, (_, k) => { const g = Math.PI*(1-k/12); return V(p.x+Math.cos(g)*R*Math.cos(b), y+Math.sin(g)*R*.95, p.z+Math.cos(g)*R*Math.sin(b)); }), dc = hsl(.58,.25,.45); tube(B, pts, t => R*.27*Math.pow(Math.sin(Math.PI*(.06+t*.86)),.8)+.004, () => dc, 9); const m = pts[6], e = V(Math.cos(b),0,Math.sin(b)), g = (x,yy,z) => m.clone().addScaledVector(e,x*R).add(V(0,yy*R,0)).add(V(-Math.sin(b),0,Math.cos(b)).multiplyScalar(z*R)); loft(B, [g(.12,.2,-.03),g(-.2,.2,-.03),g(-.22,.56,-.01)], [g(.12,.2,.03),g(-.2,.2,.03),g(-.22,.56,.01)], dc); }                // dolphins
  for (let i=0;i<9;i++){ const p = V(rnd(-1.4,1.4),rnd(-1.5,-1),rnd(-1.4,1.4)); ball(B, p, [rnd(.05,.12),.04,.03], hsl(rnd(.0,.15),.9,.55), 8, 6, rot(Y,rnd(0,TAU))); }
  for (let i=0;i<13;i++){ const a = rnd(0,TAU), d = rnd(1.15,1.75); cloud(B, V(Math.cos(a)*d, rnd(.35,CR-.08), Math.sin(a)*d), rnd(.09,.3), storm ? hsl(.62,.12,rnd(.4,.62)) : C(.96,.97,1)); }
  for (let i=0;i<14;i++) bird(B, V(rnd(-1.45,1.45), rnd(-.4,1.45), rnd(-1.45,1.45)), rnd(.08,.18), rnd(0,TAU), C(.95,.95,.97));
  fillSky(B);
  return [B.cut(), legoMat];
}

// ---------- Steam train crossing a landscape, a long plume of smoke above ----------
export function generateTrain(){
  const B = meshBuilder(), y0 = -CR, w = waves(3,.09,.9,2.4), tz = .32, bed = y0+.42, body = pick([C(.12,.36,.26),C(.62,.13,.12),C(.13,.25,.5),C(.13,.13,.15)]), red = C(.8,.16,.13), brass = C(.92,.7,.28), dark = C(.13,.13,.15), steel = C(.72,.74,.78), autumn = Math.random() < .4;
  const ground = (x,z) => { const d = Math.max(0, Math.min(1, (Math.abs(z-tz)-.34)/.35)), hill = z < tz ? .75*Math.pow(Math.max(0,(tz-z-.6)/1.4),1.3) : 0; return bed + d*(w(x,z)+hill); };
  terrain(B, 22, ground, (x,z) => Math.abs(z-tz) < .36 ? C(.52,.49,.46).multiplyScalar(rnd(.85,1.1)) : autumn ? hsl(rnd(.12,.18),.55,rnd(.36,.45)) : hsl(rnd(.24,.31),.55,rnd(.32,.42)), y0, C(.36,.25,.16));
  for (let i=0;i<17;i++) box(B, -CR+(i+.5)*2*CR/17, bed+.02, tz, .09, .05, .62, C(.36,.24,.15)); for (const s of [-1,1]){ box(B, 0, bed+.07, tz+s*.21, 2*CR, .05, .035, steel); }
  const R = bed+.095, cx = (x, y, r, L, col, seg = 20) => B.add(cylTpl(seg,false), V(x,y,tz), rot(Z,-Math.PI/2), [r,L,r], col), wheel = (x, r) => { for (const s of [-1,1]){ const z = tz+s*.21, q = rot(X,Math.PI/2), N = 20; for (let i=0;i<N;i++){ const a = i/N*TAU, b = (i+1)/N*TAU, P = (t,rr,zz) => V(x+Math.cos(t)*rr, R+r+Math.sin(t)*rr, zz); loft(B, [P(a,r*.82,z-.03),P(a,r,z-.03),P(a,r,z+.03),P(a,r*.82,z+.03)], [P(b,r*.82,z-.03),P(b,r,z-.03),P(b,r,z+.03),P(b,r*.82,z+.03)], i%1 ? steel : red); } const n = r > .15 ? 10 : 6; for (let i=0;i<n;i++){ const a = i/n*TAU; rod(B, cylTpl(5,false), V(x,R+r,z), V(x+Math.cos(a)*r*.85,R+r+Math.sin(a)*r*.85,z), .012, red); } B.add(cylTpl(12,false), V(x,R+r,z), q, [r*.22,.08,r*.22], steel); } };
  // locomotive (front at +x)
  const wx = [.12,.52,.92], wr = .2; wx.forEach(x => wheel(x, wr)); wheel(1.3,.11); box(B, .55, R+.36, tz, 1.75, .07, .3, dark); box(B, .55, R+.43, tz, 1.75, .03, .56, red);
  cx(.72, R+.66, .235, 1.12, body, 26); [.2,.48,.76,1.04].forEach(x => cx(x, R+.66, .241, .025, brass, 26)); cx(1.36, R+.66, .245, .2, dark, 26); cx(1.47, R+.66, .19, .03, dark.clone().multiplyScalar(1.6), 22); ball(B, V(1.49,R+.66,tz), .035, brass);
  cyl(B, 1.36, R+1.02, tz, .07, .3, dark, 14, [.9,1.1]); cyl(B, 1.36, R+1.18, tz, .1, .05, brass, 14); cyl(B, .86, R+.92, tz, .09, .1, brass, 14); ball(B, V(.86,R+.97,tz), [.09,.07,.09], brass, 14, 9); cyl(B, .5, R+.92, tz, .075, .1, body, 14); ball(B, V(.5,R+.97,tz), [.075,.06,.075], body, 14, 9); cyl(B, .22, R+.95, tz, .02, .1, brass, 8);
  B.add(cylTpl(14,false), V(1.5,R+.98,tz), rot(Z,-Math.PI/2), [.055,.08,.055], brass); ball(B, V(1.54,R+.98,tz), .045, C(1,.95,.6));
  for (const s of [-1,1]){ B.add(cylTpl(14,false), V(1.28,R+.24,tz+s*.3), rot(Z,-Math.PI/2), [.075,.26,.075], body); box(B, .52, R+wr-.07, tz+s*.265, .86, .035, .02, steel); rod(B, cylTpl(7,false), V(1.16,R+.24,tz+s*.3), V(.52,R+wr-.07,tz+s*.3), .014, steel); box(B, 1.585, R+.38, tz+s*.17, .06, .07, .07, dark); }
  loft(B, [V(1.46,R+.33,tz-.27),V(1.46,R+.33,tz+.27),V(1.46,R+.03,tz+.27),V(1.46,R+.03,tz-.27)], [V(1.52,R+.33,tz-.2),V(1.52,R+.33,tz+.2),V(1.64,R+.03,tz+.05),V(1.64,R+.03,tz-.05)], red);
  box(B, -.13, R+.62, tz, .42, .4, .54, body); box(B, -.32, R+.98, tz, .04, .36, .54, body); for (const s of [-1,1]){ box(B, .06, R+.98, tz+s*.25, .04, .36, .04, body); box(B, -.13, R+.62, tz+s*.275, .3, .26, .012, brass.clone().multiplyScalar(.9)); box(B, -.13, R+.62, tz+s*.28, .27, .23, .012, body); } box(B, .06, R+.88, tz, .04, .18, .5, body); for (let i=0;i<5;i++){ const t = i/5*2-1, u = (i+1)/5*2-1, g = t => R+1.2-.07*t*t; loft(B, [V(-.42,g(t),tz+t*.32),V(-.42,g(u),tz+u*.32),V(-.42,g(u)-.03,tz+u*.32),V(-.42,g(t)-.03,tz+t*.32)], [V(.13,g(t),tz+t*.32),V(.13,g(u),tz+u*.32),V(.13,g(u)-.03,tz+u*.32),V(.13,g(t)-.03,tz+t*.32)], dark); }
  ball(B, V(-.1,R+.98,tz), .075, C(.95,.75,.6)); cyl(B, -.1, R+1.065, tz, .08, .05, C(.2,.25,.45), 10); box(B, -.1, R+.85, tz, .14, .18, .18, C(.25,.35,.6));
  // tender and first coach
  box(B, -.43, R+.3, tz, .1, .04, .06, dark); wheel(-.62,.1); wheel(-.9,.1); box(B, -.76, R+.23, tz, .6, .05, .4, dark); box(B, -.76, R+.44, tz, .56, .36, .5, body); for (let i=0;i<46;i++) B.add(icoTpl(), V(-.76+rnd(-.23,.23), R+.63+rnd(0,.08), tz+rnd(-.2,.2)), rot(Y,rnd(0,6)), [rnd(.03,.07),rnd(.03,.06),rnd(.03,.07)], C(.09,.09,.11).multiplyScalar(rnd(.8,1.8)));
  const coach = pick([C(.72,.2,.16),C(.9,.78,.5),C(.3,.45,.65)]); box(B, -1.09, R+.3, tz, .1, .04, .06, dark); wheel(-1.3,.1); box(B, -1.42, R+.52, tz, .54, .6, .5, coach); box(B, -1.42, R+.84, tz, .56, .06, .56, dark); for (const s of [-1,1]) for (const x of [-1.27,-1.47]) box(B, x, R+.6, tz+s*.252, .13, .2, .012, C(1,.88,.5));
  // smoke: small and dense at the chimney, then growing into big clouds
  for (let i=0;i<34;i++){ const t = i/33, r = .055+.3*Math.pow(t,.8); ball(B, V(1.36-t*2.75+rnd(-.5,.5)*r, Math.min(CR-.1, R+1.26+Math.pow(t,.55)*1.02+rnd(-.6,.6)*r), tz-t*.55+rnd(-1,1)*r), r*rnd(.6,1), hsl(.6,.06,.72+.2*t+rnd(-.05,.05)), 12, 8); }
  const spots = scatter(34, .24, .08, r => { const x = rnd(-CR+.08,CR-.08), z = rnd(-CR+.08,CR-.08); return Math.abs(z-tz) < .44+r*.7 ? null : V(x,0,z); });
  spots.forEach(({p,r}, i) => { const y = ground(p.x,p.z)-.02; if (i === 3 || i === 7){ const s = r*1.7, h = s*.75; box(B, p.x, y+h/2, p.z, s*1.3, h, s, C(.94,.88,.76)); const tri = e => [V(e,y+h,p.z-s*.6),V(e,y+h,p.z+s*.6),V(e,y+h+s*.6,p.z)]; loft(B, tri(p.x-s*.75), tri(p.x+s*.75), C(.7,.27,.18)); box(B, p.x, y+h*.38, p.z+s*.5, s*.25, h*.7, .015, C(.4,.25,.14)); for (const k of [-.4,.4]) box(B, p.x+k*s, y+h*.55, p.z+s*.5, s*.2, h*.3, .015, C(1,.85,.45)); return; }
    const H = Math.min(r*rnd(4.5,6.5), 1.5); Math.random() < .45 ? pineTree(B, p.x, y, p.z, H, hsl(rnd(.35,.43),.5,rnd(.22,.3)), C(.35,.22,.12)) : leafTree(B, p.x, y, p.z, H*.9, () => autumn ? hsl(rnd(.0,.13),.85,rnd(.42,.54)) : hsl(rnd(.22,.35),.6,rnd(.3,.44)), C(.4,.27,.16)); });
  { const x = rnd(-.9,.3), z = tz+.52, y = ground(x,z); cyl(B, x, y+.5, z, .022, 1, C(.9,.9,.9), 8); box(B, x+.14, y+.94, z, .3, .07, .02, red); box(B, x+.25, y+.94, z+.012, .04, .07, .01, WHITE); }                        // signal
  for (let i=0;i<6;i++) cloud(B, V(rnd(-1.5,1.5), rnd(.7,CR-.1), rnd(-1.5,1.5)), rnd(.08,.2)); for (let i=0;i<10;i++) bird(B, V(rnd(-1.45,1.45), rnd(-.1,1.45), rnd(-1.45,1.45)), rnd(.07,.15), rnd(0,TAU), pick([BLACK,WHITE,C(.7,.2,.15)]));
  fillSky(B);
  return [B.cut(), legoMat];
}

// ---------- Clockwork: trains of meshing gears from tiny to huge on several levels, axles, springs, a dial and a pendulum ----------
export function generateClockwork(){
  const B = meshBuilder(), M = .056, metals = [hsl(.12,.7,.52), hsl(.13,.55,.62), hsl(.055,.6,.48), C(.7,.72,.77), C(.42,.44,.5), hsl(.09,.65,.4), hsl(.02,.55,.42), hsl(.55,.25,.5)];
  const ringZ = (x, y, z, r0, r1, t, col, N, a0 = 0) => { const P = (a, r, s) => V(x+Math.cos(a)*r, y+Math.sin(a)*r, z+s*t/2); for (let i=0;i<N;i++){ const a = a0+i/N*TAU, b = a0+(i+1)/N*TAU; loft(B, [P(a,r0,-1),P(a,r1,-1),P(a,r1,1),P(a,r0,1)], [P(b,r0,-1),P(b,r1,-1),P(b,r1,1),P(b,r0,1)], col); } };
  const qz = rot(X, Math.PI/2), disc = (x, y, z, r, t, col, seg = 18) => B.add(cylTpl(seg,false), V(x,y,z), qz, [r,t,r], col);
  const gear = (x, y, z, n, ph, col) => { const r = M*n/2, t = rnd(.07,.12), root = r-M*.55, tip = r+M*.45, P = (a, rr, s) => V(x+Math.cos(a)*rr, y+Math.sin(a)*rr, z+s*t/2);
    for (let i=0;i<n;i++){ const a = ph+i/n*TAU, w = TAU/n; loft(B, [P(a-w*.29,root,-1),P(a-w*.29,root,1),P(a+w*.29,root,1),P(a+w*.29,root,-1)], [P(a-w*.13,tip,-1),P(a-w*.13,tip,1),P(a+w*.13,tip,1),P(a+w*.13,tip,-1)], col); }
    const hub = Math.max(.035, r*.16), dark = col.clone().multiplyScalar(.72), lite = col.clone().lerp(WHITE,.25);
    if (r < .24) disc(x, y, z, root+.004, t, col, 24); else { const rim = root-Math.max(.05,r*.13), k = pick([4,5,6]), curved = Math.random() < .4; ringZ(x, y, z, rim, root+.004, t, col, Math.min(48,n*2));
      for (let i=0;i<k;i++){ const a = ph+i/k*TAU; if (curved) tube(B, [0,1,2,3,4].map(u => { const rr = hub+(rim-hub)*u/4, g = a+.7*Math.sin(u/4*Math.PI*.5); return V(x+Math.cos(g)*rr, y+Math.sin(g)*rr, z); }), () => Math.max(.018,r*.035), () => col, 6);
        else { const c = Math.cos(a), s = Math.sin(a), w0 = Math.max(.024,r*.07), w1 = w0*.7, Q = (rr, w, h) => V(x+c*rr-s*w, y+s*rr+c*w, z+h*t*.35); loft(B, [Q(hub*.8,-w0,-1),Q(hub*.8,w0,-1),Q(hub*.8,w0,1),Q(hub*.8,-w0,1)], [Q(rim+.01,-w1,-1),Q(rim+.01,w1,-1),Q(rim+.01,w1,1),Q(rim+.01,-w1,1)], col); } } }
    disc(x, y, z, hub, t*1.5, dark, 14); disc(x, y, z, hub*.55, t*1.9, lite, 10); };
  const levels = [-1.3,-.82,-.34,.14,.62], all = [];
  levels.forEach((z, li) => { const placed = [], fits = (x, y, r) => Math.abs(x) < CR-.12 && Math.abs(y) < CR-.12 && placed.every(g => Math.hypot(g.x-x,g.y-y) > g.r+r+M*1.1);
    const n0 = pick([44,38,30,50]), first = {x:rnd(-.8,.8), y:rnd(-.8,.8), n:n0, r:M*n0/2, ph:rnd(0,1)}; placed.push(first);
    for (let t=0;t<600 && placed.length<15;t++){ const p = pick(placed), n = Math.round(8+34*Math.pow(Math.random(),2.2)), r = M*n/2, a = rnd(0,TAU), d = p.r+r, x = p.x+Math.cos(a)*d, y = p.y+Math.sin(a)*d;
      if (!(Math.abs(x) < CR-.12 && Math.abs(y) < CR-.12) || !placed.every(g => g === p || Math.hypot(g.x-x,g.y-y) > g.r+r+M*1.1)) continue;
      const f = (((a-p.ph)*p.n/TAU)%1+1)%1; placed.push({x, y, n, r, ph:a+Math.PI-(.5-f)*TAU/n}); }                                 // the teeth reach into the gaps of the neighbour
    placed.forEach((g, i) => { gear(g.x, g.y, z, g.n, g.ph, pick(metals).clone().offsetHSL(0,0,rnd(-.04,.05))); all.push({...g, z}); const L = rnd(.3,.62)*(i%3?1:1.7); rod(B, cylTpl(9,false), V(g.x,g.y,z-L/2), V(g.x,g.y,z+L/2), .022, C(.78,.8,.84)); });
  });
  for (let i=0;i<9;i++){ const x = rnd(-1.4,1.4), y = rnd(-1.2,1.2), z = rnd(-1.4,1.1), R = rnd(.05,.13), L = rnd(.3,.8), T = 5+(Math.random()*5|0), N = T*9, ax = pick([0,1]); tube(B, Array.from({length:N+1}, (_, k) => { const a = k/N*T*TAU, u = (k/N-.5)*L; return ax ? V(x+Math.cos(a)*R, y+u, z+Math.sin(a)*R) : V(x+u, y+Math.cos(a)*R, z+Math.sin(a)*R); }), () => .012, () => C(.8,.82,.88), 5); }           // springs
  { const x = rnd(-.45,.45), y = rnd(.1,.5), z = 1.24, R = rnd(.8,1), ivory = C(.95,.92,.82); ringZ(x, y, z, R*.68, R, .05, ivory, 60); ringZ(x, y, z+.01, R, R*1.07, .1, metals[0], 60); ringZ(x, y, z+.01, R*.64, R*.68, .08, metals[0], 48);
    for (let i=0;i<60;i++){ const a = i/60*TAU, big = i%5 === 0; box(B, x+Math.cos(a)*R*(big?.84:.95), y+Math.sin(a)*R*(big?.84:.95), z+.03, big?R*.2:.035, big?.04:.012, .02, i%15 ? BLACK : C(.7,.15,.12), rot(Z,a)); }
    for (const [L,w,a,zz] of [[.52,.05,rnd(0,TAU),.07],[.86,.034,rnd(0,TAU),.11],[.92,.012,rnd(0,TAU),.15]]){ const c = Math.cos(a), s = Math.sin(a), Q = (u,k,h) => V(x+c*u*R-s*k, y+s*u*R+c*k, z+zz+h); loft(B, [Q(-.16,-w,0),Q(-.16,w,0),Q(-.16,w,.02),Q(-.16,-w,.02)], [Q(L,-w*.2,0),Q(L,w*.2,0),Q(L,w*.2,.02),Q(L,-w*.2,.02)], w < .02 ? C(.8,.15,.12) : C(.12,.14,.25)); } disc(x, y, z+.1, .06, .16, metals[0]);
    const a = rnd(-.35,.35), e = V(x+Math.sin(a)*(y+CR-.3), -CR+.3, z-.12); rod(B, cylTpl(8,false), V(x,y,z-.12), e, .02, metals[3]); disc(e.x, e.y, e.z, .24, .07, metals[0], 30); disc(e.x, e.y, e.z+.04, .17, .03, metals[1], 26); disc(e.x, e.y, e.z+.06, .05, .03, C(.75,.15,.14)); }          // pendulum
  for (let i=0;i<70;i++){ const p = V(rnd(-CR,CR),rnd(-CR,CR),rnd(-CR,CR)), r = rnd(.012,.035); disc(p.x, p.y, p.z, r*1.6, r, pick(metals), 6); disc(p.x, p.y, p.z-r*2, r*.7, r*4, C(.7,.72,.77), 7); }                               // screws
  for (const c of B.empty()){ const n = pick([8,11,14]); gear(c.x+rnd(-.1,.1), c.y+rnd(-.1,.1), c.z, n, rnd(0,1), pick(metals)); }
  return [B.cut(), legoMat];
}

// ---------- Volcano island: an eruption, rivers of lava, jungle, a lagoon and dinosaurs from huge to tiny ----------
const lerpList = (L, t) => { const u = Math.max(0, Math.min(.9999, t))*(L.length-1), i = Math.floor(u); return L[i]+(L[i+1]-L[i])*(u-i); };
function curveOf(B, f, pts, radii, col, seg = 10, n = 22){ const c = new THREE.CatmullRomCurve3(pts.map(p => f(...p))); tube(B, Array.from({length:n+1}, (_, i) => c.getPoint(i/n)), t => lerpList(radii, t), col, seg); }
function dino(B, kind, p, s, a, col){
  const q = rot(Y, a), f = (x, y, z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p), light = col.clone().lerp(C(.95,.9,.7),.45), dark = col.clone().multiplyScalar(.6), skin = t => Math.sin(t*50) > .45 ? dark : col, R = L => L.map(v => v*s), big = s > .35;
  const leg = (x, z, h, r, back) => curveOf(B, f, [[x,h,z],[x+back,h*.5,z*1.12],[x-back*.3,.03,z*1.12]], R([r*1.25,r*.85,r*.8]), () => col, 8, 6), n = big ? 30 : 16, seg = big ? 12 : 8, eye = (x, y, z) => { for (const k of [-1,1]){ ball(B, f(x,y,z*k), s*.024, C(1,.85,.3), 7, 5); ball(B, f(x+.008,y,z*1.22*k), s*.013, BLACK, 6, 4); } };
  if (kind === 'long'){ curveOf(B, f, [[-1.35,.32,.12],[-.85,.42,.03],[-.4,.58,0],[.05,.62,0],[.4,.72,0],[.62,1.05,0],[.75,1.42,0],[.98,1.58,0]], R([.01,.06,.17,.26,.2,.1,.065,.05]), skin, seg, n); ball(B, f(1.05,1.57,0), [s*.12,s*.07,s*.065], col, 10, 7, q); ball(B, f(1.13,1.54,0), [s*.075,s*.045,s*.05], light, 9, 6, q); eye(1.04,1.61,.055); for (const [x,b] of [[-.28,-.04],[.25,.04]]) for (const z of [-.16,.16]) leg(x, z, .5, .075, b); }
  else if (kind === 'rex'){ curveOf(B, f, [[-1.05,.55,.1],[-.65,.56,0],[-.25,.6,0],[.1,.66,0],[.32,.86,0],[.45,.98,0]], R([.01,.07,.17,.2,.13,.1]), skin, seg, n); ball(B, f(.56,1.02,0), [s*.19,s*.11,s*.1], col, 12, 8, q); ball(B, f(.66,.9,0), [s*.15,s*.04,s*.075], light, 10, 6, q.clone().multiply(rot(Z,-.25))); eye(.55,1.09,.085);
    for (let i=0;i<5;i++) for (const k of [-1,1]) B.add(cylTpl(5,false), f(.58+i*.035,.945,k*.065), q.clone().multiply(rot(X,Math.PI)), [s*.012,s*.045,s*.012], WHITE, [1,0]); for (const z of [-.13,.13]){ curveOf(B, f, [[-.05,.55,z],[.1,.34,z*1.15],[-.06,.16,z*1.15],[.02,.03,z*1.15]], R([.12,.08,.04,.045]), () => col, 8, 9); ball(B, f(.07,.025,z*1.15), [s*.09,s*.025,s*.05], dark, 8, 5, q); curveOf(B, f, [[.28,.7,z*.9],[.36,.6,z],[.42,.63,z]], R([.03,.02,.012]), () => col, 6, 4); } }
  else { curveOf(B, f, [[-.85,.3,.08],[-.5,.36,0],[-.1,.5,0],[.25,.4,0],[.5,.26,0]], R([.01,.07,.2,.16,.07]), skin, seg, n); ball(B, f(.58,.24,0), [s*.11,s*.06,s*.06], light, 9, 6, q); eye(.58,.28,.05); for (const [x,b] of [[-.22,-.03],[.24,.03]]) for (const z of [-.12,.12]) leg(x, z, .32, .055, b);
    for (let i=0;i<9;i++){ const u = i/8, x = -.6+u*1.0, y = lerpList([.36,.5,.68,.66,.45],u), h = .07+.17*Math.sin(Math.PI*Math.min(1,.12+u*.8)), z = i%2 ? .03 : -.03; loft(B, [f(x-h*.55,y-.02,z),f(x,y+h,z*1.6),f(x+h*.55,y-.02,z)], [f(x-h*.55,y-.02,z+.02),f(x,y+h,z*1.6+.02),f(x+h*.55,y-.02,z+.02)], hsl(.05+u*.05,.8,.52)); } }
}
export function palm(B, x, y, z, H){
  const a = rnd(0,TAU), b = rnd(.12,.3)*H, pts = Array.from({length:7}, (_, i) => { const t = i/6; return V(x+Math.cos(a)*b*t*t, y+H*t, z+Math.sin(a)*b*t*t); }), top = pts[6]; tube(B, pts, t => H*.04*(1.2-t*.55), t => C(.5,.37,.23).multiplyScalar(Math.round(t*14)%2 ? 1 : .8), 7);
  const n = 8, g = hsl(rnd(.24,.34),.6,rnd(.3,.42)); for (let i=0;i<n;i++){ const e = i/n*TAU+rnd(-.2,.2), L = H*rnd(.36,.5), w = L*.13, P = (u, s, k) => V(top.x+Math.cos(e)*L*u-Math.sin(e)*w*s*Math.sin(Math.PI*(.12+u*.85)), top.y+L*(.42*u-.95*u*u)-Math.abs(s)*w*.4+k, top.z+Math.sin(e)*L*u+Math.cos(e)*w*s*Math.sin(Math.PI*(.12+u*.85))); for (let j=0;j<4;j++) for (const s of [-1,1]) loft(B, [P(j/4,0,0),P(j/4,s,0),P(j/4,s,.006),P(j/4,0,.008)], [P((j+1)/4,0,0),P((j+1)/4,s,0),P((j+1)/4,s,.006),P((j+1)/4,0,.008)], g.clone().offsetHSL(0,0,j%2*.03)); }
  for (let i=0;i<3;i++) ball(B, top.clone().add(V(Math.cos(i*2.1)*H*.05,-H*.03,Math.sin(i*2.1)*H*.05)), H*.035, C(.42,.27,.15), 7, 5);
}
export function generateVolcano(){
  const B = meshBuilder(), y0 = -CR, sea = y0+.3, vx = pick([-1,1])*rnd(.4,.6), vz = -rnd(.45,.65), top = rnd(.15,.45), w = waves(4,.055,1.2,3.4), flows = Array.from({length:4+(Math.random()*3|0)}, (_, i, n) => rnd(0,TAU)), crater = .24;
  const D = (x, z) => Math.hypot(x-vx, z-vz), ground = (x, z) => { const d = D(x,z), shore = 1.62+.12*Math.sin(Math.atan2(z,x)*3+flows[0])-Math.hypot(x*.92,z*.92), h = sea+Math.max(-.16, Math.min(.2, shore*.45))+w(x,z)*Math.min(1,Math.max(.2,shore*2)), cone = top-(d-crater)*1.75+.09*Math.sin(Math.atan2(z-vz,x-vx)*7+flows[1]*3)*Math.min(1,d); return d < crater ? top-.16*(1-Math.pow(d/crater,4)) : Math.max(h, Math.min(top, cone+.35*Math.pow(Math.max(0,d-crater),2))); };
  const lava = (x, z) => { const d = D(x,z), a = Math.atan2(z-vz,x-vx); return d < crater*.85 || d < 1.15 && flows.some((f, i) => d < .6+.18*(i%4) && Math.abs(((a-f-.35*Math.sin(d*6+i))%TAU+TAU*1.5)%TAU-Math.PI) < .055/Math.max(.15,d)+.03); };
  terrain(B, 34, (x,z) => Math.max(sea, ground(x,z)), (x, z, h) => { const g = ground(x,z), d = D(x,z); return lava(x,z) ? hsl(rnd(.03,.11),1,rnd(.5,.6)) : g < sea ? hsl(.5+Math.min(.07,(sea-g)*.6),.7,rnd(.46,.54)) : g < sea+.05 ? C(.9,.82,.6).multiplyScalar(rnd(.95,1.03)) : g > sea+.62 ? C(.3,.26,.26).multiplyScalar(rnd(.8,1.15)).lerp(C(.5,.25,.18), Math.max(0,.35-d*.4)) : hsl(rnd(.25,.33),.5,rnd(.27,.37)); }, y0, C(.34,.27,.22));
  for (let i=0;i<46;i++){ const t = i/45, r = .07+.36*Math.pow(t,.9); ball(B, V(vx+(-vx*.75)*t+rnd(-.7,.7)*r, Math.min(CR-.14, top+.12+Math.pow(t,.75)*(CR-top)*.95+rnd(-.5,.5)*r), vz+t*.5+rnd(-.8,.8)*r), r*rnd(.55,.95), t < .16 ? hsl(rnd(.03,.1),1,.55) : hsl(.62,.06,.3+.35*t+rnd(-.05,.05)), 11, 7); }      // ash cloud
  for (let i=0;i<34;i++){ const a = rnd(0,TAU), v = rnd(.25,.95), T = rnd(.2,1.05), P = t => V(vx+Math.cos(a)*v*t, top+1.35*v*t*1.6-1.15*t*t+.1, vz+Math.sin(a)*v*t); if (P(T).y < ground(P(T).x,P(T).z)) continue; ball(B, P(T), rnd(.02,.06), C(.25,.15,.13), 7, 5); for (let k=1;k<5;k++) ball(B, P(T-k*.05), .032-.005*k, hsl(.11-k*.018,1,.55), 6, 4); }                                // lava bombs with tails
  const free = [], land = (x, z, lo = sea+.045, hi = sea+.6) => { const g = ground(x,z); return g > lo && g < hi && !lava(x,z) && !lava(x+.08,z) && !lava(x-.08,z) && !lava(x,z+.08) && !lava(x,z-.08); };
  const herd = [['long',rnd(.62,.78)],['rex',rnd(.5,.62)],['spike',rnd(.42,.55)],['long',.3],['spike',.24],['rex',.2],['rex',.17],['long',.22],['spike',.16],['rex',.13]];
  for (const [k,s] of herd) for (let t=0;t<260;t++){ const x = rnd(-1.15,1.15), z = rnd(-1.15,1.2), r = s*.62; if (!land(x,z) || D(x,z) < .75+r*.4 || !free.every(o => Math.hypot(o.x-x,o.z-z) > o.r+r)) continue; free.push({x,z,r}); dino(B, k, V(x,ground(x,z)-.02,z), s, rnd(0,TAU), hsl(pick([.07,.28,.42,.55,.95,.12]),rnd(.35,.6),rnd(.4,.52))); break; }
  let n = 0; for (let t=0;t<900 && n<42;t++){ const H = .16+.85*Math.pow(Math.random(),1.8), x = rnd(-CR+.08,CR-.08), z = rnd(-CR+.08,CR-.08); if (!land(x,z) || !free.every(o => Math.hypot(o.x-x,o.z-z) > o.r*.8+H*.14)) continue; free.push({x,z,r:H*.14}); n++; const y = ground(x,z)-.02; Math.random() < .55 ? palm(B, x, y, z, H) : Math.random() < .5 ? leafTree(B, x, y, z, H*.8, () => hsl(rnd(.25,.4),.6,rnd(.25,.4)), C(.38,.26,.16)) : (() => { for (let i=0;i<7;i++){ const a = i/7*TAU, L = H*.35, c = V(x,y,z), m = V(x+Math.cos(a)*L*.5,y+L*.6,z+Math.sin(a)*L*.5), e = V(x+Math.cos(a)*L,y+L*.25,z+Math.sin(a)*L); tube(B, [c,m,e], t => L*.07*(1.15-t), () => hsl(.33,.65,.35), 5); } })(); }
  const gull = (c, s, a, col) => { const q = rot(Y, a).multiply(rot(X, rnd(-.4,.4))), f = (x,y,z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(c); ball(B, c, [s*.34,s*.09,s*.09], col, 9, 6, q); B.add(cylTpl(6,false), f(.58,.02,0), q.clone().multiply(rot(Z,-Math.PI/2)), [s*.06,s*.5,s*.06], col, [1,0]); B.add(cylTpl(5,false), f(.2,.13,0), q.clone().multiply(rot(Z,1.1)), [s*.05,s*.36,s*.02], hsl(.04,.8,.5), [1,0]);
    for (const k of [-1,1]) for (const [A,E,G] of [[[.2,.04,0],[.25,.3,.6],[-.25,.02,0]],[[.25,.3,.6],[-.1,.12,1.35],[-.25,.02,0]]]) loft(B, [A,E,G].map(([x,y,z]) => f(x,y,z*k)), [A,E,G].map(([x,y,z]) => f(x,y-.03,z*k)), col.clone().offsetHSL(.02,0,.08)); };                    // pterosaurs
  scatter(9, .42, .12, r => { const p = V(rnd(-1,1)*(CR-r*.8), rnd(-.35,CR-.15), rnd(-1,1)*(CR-r*.8)); return D(p.x,p.z) < .6 || p.y < ground(p.x,p.z)+.3 ? null : p; }, free.filter(o => o.r > .2).map(o => ({p:V(o.x,-.7,o.z), r:o.r*.8}))).forEach(({p,r}) => gull(p, r*.85, rnd(0,TAU), hsl(pick([.06,.55,.95,.1]),.45,.45)));
  fillSky(B, C(.93,.93,.96));
  return [B.cut(), legoMat];
}

// ---------- Coral reef: a rocky sea bed with many kinds of coral, sponges, anemones, kelp, fish and a turtle ----------
function littleFish(B, c, s, a, main, second, tilt = 0){
  const q = rot(Y, a).multiply(rot(Z, tilt)), f = (x, y, z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(c), big = s > .12, fin = (pts, col) => loft(B, pts.map(([x,y]) => f(x,y,-.03)), pts.map(([x,y]) => f(x,y,.03)), col);
  ball(B, c, [s, s*.55, s*.24], (x) => Math.abs(x-.4) < .13 || Math.abs(x+.25) < .13 ? second : main, big ? 22 : 12, big ? 12 : 7, q);
  fin([[-.8,0],[-1.4,.5],[-1.2,0],[-1.4,-.5]], main); fin([[.3,.45],[-.2,.85],[-.55,.35]], main); fin([[.1,-.45],[-.25,-.8],[-.45,-.35]], main);
  for (const k of [-1,1]){ ball(B, f(.66,.14,k*.17), s*.1, WHITE, 7, 5); ball(B, f(.69,.14,k*.23), s*.06, BLACK, 6, 4); }
}
export function generateReef(){
  const B = meshBuilder(), y0 = -CR, w = waves(4,.11,.9,2.6), hx = rnd(-.6,.6), hz = rnd(-.6,.6), ground = (x, z) => y0+.42+w(x,z)+.75*Math.exp(-((x-hx)**2+(z-hz)**2)*1.5), taken = [];
  terrain(B, 26, (x,z) => Math.max(y0+.08, ground(x,z)), (x,z,h) => h > y0+.72 ? hsl(rnd(.75,.92),.18,rnd(.33,.45)) : C(.88,.78,.55).multiplyScalar(rnd(.9,1.04)), y0, C(.5,.4,.32));
  const hues = [.95,.02,.07,.13,.47,.55,.76,.85,.3], colr = () => hsl(pick(hues)+rnd(-.02,.02), rnd(.65,.9), rnd(.48,.62)), lim = CR-.05, inb = p => Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)) < lim;
  const branch = (p, d, len, r, depth, col, flat) => {                      // stag horn (all round) or sea fan (in one plane)
    const q = p.clone().addScaledVector(d, len); if (!inb(q)) return; const tip = depth === 0;
    rod(B, cylTpl(7,false), p, q, r, col); ball(B, q, r*(tip ? 1.15 : 1.02), tip ? col.clone().lerp(WHITE,.55) : col, 7, 5); if (tip) return;
    for (let k=0, n = flat ? 2 : 2+(Math.random()*1.6|0); k<n; k++){ const e = flat ? d.clone().applyAxisAngle(flat, (k?1:-1)*rnd(.2,.6)) : d.clone().add(V(rnd(-.8,.8),rnd(0,.6),rnd(-.8,.8))).normalize(); branch(q, e, len*rnd(.72,.95), r*.8, depth-1, col, flat); } };
  const kinds = {
    horn(x,y,z,s){ const c = colr(), n = s > .35 ? 5 : 3; for (let i=0;i<n;i++) branch(V(x,y-.03,z), V(rnd(-.7,.7),1,rnd(-.7,.7)).normalize(), s*.5, s*.085, s > .35 ? 4 : 3, c); },
    fan(x,y,z,s){ const c = colr(), a = rnd(0,TAU), pl = V(Math.cos(a),0,Math.sin(a)); for (let i=-1;i<2;i++) branch(V(x,y-.03,z), Y.clone().applyAxisAngle(pl, i*.4), s*.46, s*.05, s > .3 ? 5 : 4, c, pl); },
    brain(x,y,z,s){ const c = colr(), d = c.clone().multiplyScalar(.5), k = rnd(9,14), p = rnd(0,6); ball(B, V(x,y+s*.2,z), [s*.8,s*.62,s*.75], (a,b,e) => Math.sin(k*a+2.4*Math.sin(k*.6*e+p)+k*.6*b)*Math.cos(k*.7*e+2*Math.sin(k*.5*a)) > .12 ? d : c, s > .3 ? 56 : 30, s > .3 ? 36 : 20); },
    table(x,y,z,s){ const c = colr(); let yy = y; for (let i=0, n = s > .3 ? 3 : 2; i<n; i++){ const h = s*rnd(.35,.6), R = s*rnd(.75,1.1)*(1-i*.24), ox = x+rnd(-.1,.1)*s, oz = z+rnd(-.1,.1)*s; cyl(B, ox, yy+h/2, oz, s*.13, h, c.clone().multiplyScalar(.7), 9, [1,1.5]); yy += h; cyl(B, ox, yy, oz, R, s*.09, c, 22, [.72,1]); for (let k=0;k<R*70;k++){ const a = rnd(0,TAU), r = R*Math.sqrt(Math.random())*.95; ball(B, V(ox+Math.cos(a)*r, yy+s*.05, oz+Math.sin(a)*r), s*rnd(.03,.06), c.clone().lerp(WHITE,.3), 6, 4); } } },
    sponge(x,y,z,s){ const c = colr(), dark = c.clone().multiplyScalar(.35); for (let i=0, n = 3+(Math.random()*5|0); i<n; i++){ const a = rnd(0,TAU), r = s*rnd(.05,.5), h = s*rnd(.5,2), R = s*rnd(.12,.22), px = x+Math.cos(a)*r, pz = z+Math.sin(a)*r; cyl(B, px, y+h/2-.03, pz, R, h, c.clone().offsetHSL(0,0,rnd(-.06,.06)), 12, [.65,1]); cyl(B, px, y+h-.03, pz, R*1.1, R*.35, c.clone().lerp(WHITE,.25), 12); cyl(B, px, y+h-.03, pz, R*.75, R*.37, dark, 12); } },
    anemone(x,y,z,s){ const c = colr(), t = c.clone().lerp(WHITE,.5), n = s > .25 ? 46 : 26; cyl(B, x, y+s*.12, z, s*.42, s*.3, c.clone().multiplyScalar(.6), 14, [1.15,.9]); for (let i=0;i<n;i++){ const a = i*2.4, u = Math.sqrt((i+.5)/n), o = V(Math.cos(a),0,Math.sin(a)), L = s*rnd(.5,.75), p = V(x,y+s*.26,z).addScaledVector(o, u*s*.36), m = p.clone().addScaledVector(o,u*L*.4).add(V(rnd(-.1,.1)*s,L*.6,rnd(-.1,.1)*s)), e = m.clone().addScaledVector(o,u*L*.35).add(V(rnd(-.12,.12)*s,L*.35,rnd(-.12,.12)*s)); tube(B, [p,m,e], k => s*.05*(1-k*.25), k => k > .8 ? t : c, 6); }
      const f = V(x+rnd(-.2,.2)*s, y+s*1.15, z+rnd(-.2,.2)*s); if (inb(f)){ littleFish(B, f, Math.min(.15,s*.42), rnd(0,TAU), C(1,.45,.08), WHITE, rnd(-.3,.3)); } } };
  const spots = scatter(74, .6, .09, r => { const x = rnd(-1,1)*(CR-r*.55), z = rnd(-1,1)*(CR-r*.55); return V(x, ground(x,z), z); }, [], 130);
  spots.forEach(({p,r}, i) => { const k = i < 7 ? ['horn','brain','table','fan','horn','sponge','anemone'][i] : pick(['horn','horn','fan','brain','table','sponge','sponge','anemone']); kinds[k](p.x, Math.max(y0+.08,p.y), p.z, r*.95); taken.push({p:p.clone().add(V(0,r*.8,0)), r:r*1.05}); });
  for (let g=0;g<3;g++){ const gx = rnd(-1.2,1.2), gz = rnd(-1.2,1.2), c = hsl(rnd(.2,.32),.6,.34); for (let i=0, n = 3+(Math.random()*4|0); i<n; i++){          // kelp up to the surface
    const x = gx+rnd(-.22,.22), z = gz+rnd(-.22,.22), y = ground(x,z)-.03, H = rnd(.5,1)*(CR-.05-y), p = rnd(0,6), S = t => V(x+.12*Math.sin(t*6+p)*t*1.4, y+H*t, z+.12*Math.cos(t*5+p)*t*1.4); tube(B, Array.from({length:13},(_,k) => S(k/12)), t => .02*(1.2-t*.7), () => c, 6);
    for (let k=1;k<H*9;k++){ const o = S(k/(H*9)), a = k*2.4, L = rnd(.13,.24), e = V(Math.cos(a),.5,Math.sin(a)), s = V(-Math.sin(a),0,Math.cos(a)).multiplyScalar(L*.17), m = o.clone().addScaledVector(e,L*.5), t = o.clone().addScaledVector(e,L).add(V(0,-L*.2,0)), d = V(0,.008,0), col = c.clone().offsetHSL(rnd(-.02,.02),0,rnd(.02,.12)), pl = [o, m.clone().add(s), t, m.clone().sub(s)]; loft(B, pl, pl.map(v => v.clone().add(d)), col); } } }
  { const s = rnd(.34,.44), c = V(rnd(-.6,.6), rnd(.75,.95), rnd(-.6,.6)), q = rot(Y, rnd(0,TAU)).multiply(rot(X, rnd(-.3,.3))).multiply(rot(Z, rnd(-.05,.3))), f = (x,y,z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(c), skin = C(.42,.62,.38), shell = C(.45,.3,.14), sh2 = C(.75,.58,.28);       // turtle
    ball(B, f(0,.06,0), [s,s*.42,s*.8], (x,y,z) => Math.abs(Math.sin(x*6)) < .22 || Math.abs(Math.sin(z*5+.8)) < .2 ? sh2 : shell, 44, 26, q); ball(B, f(0,-.05,0), [s*.95,s*.25,s*.74], C(.9,.82,.58), 20, 10, q); tube(B, [f(.85,.02,0),f(1.12,.1,0)], () => s*.17, () => skin, 10); ball(B, f(1.32,.14,0), [s*.27,s*.2,s*.19], skin, 14, 9, q);
    for (const k of [-1,1]){ ball(B, f(1.44,.2,k*.15), s*.045, BLACK, 7, 5); const F = P => loft(B, P.map(([x,y,z]) => f(x,y,z*k)), P.map(([x,y,z]) => f(x,y-.07,z*k)), skin); F([[.72,0,.45],[.35,0,.68],[.0,.28,1.25],[-.25,.42,1.75],[.3,.3,1.35]]); F([[-.62,0,.4],[-.8,0,.2],[-1.3,-.06,.45],[-1.2,-.05,.72]]); } taken.push({p:c, r:s*1.25}); }
  for (let i=0;i<9;i++){ const x = rnd(-1.3,1.3), z = rnd(-1.3,1.3), y = ground(x,z)+.02, s = rnd(.07,.16), a0 = rnd(0,6), c = pick([C(.95,.35,.15),C(.85,.15,.3),C(.95,.7,.2)]); for (let k=0;k<5;k++){ const a = a0+k/5*TAU; rod(B, cylTpl(7,false), V(x,y,z), V(x+Math.cos(a)*s,y+.01,z+Math.sin(a)*s), s*.17, c); ball(B, V(x+Math.cos(a)*s,y+.01,z+Math.sin(a)*s), s*.17, c, 7, 5); } }    // starfish
  const free = r => { const x = rnd(-1,1)*(CR-r), z = rnd(-1,1)*(CR-r), g = ground(x,z)+r+.1; return g > CR-r ? null : V(x, rnd(g, CR-r), z); };
  scatter(22, .3, .08, free, taken, 160).forEach(({p,r}) => { const c = colr(); taken.push({p,r}); littleFish(B, p, r*.72, rnd(0,TAU), c, pick([WHITE,BLACK,C(1,.85,.2),C(.15,.3,.8)]), rnd(-.25,.25)); });
  for (let g=0;g<4;g++){ const h = free(.3); if (!h) continue; const c = colr(), a = rnd(0,TAU), L = rnd(.035,.06); scatter(22, L*1.5, L*1.4, () => { const p = h.clone().add(V(rnd(-.55,.55),rnd(-.3,.3),rnd(-.55,.55))); return inb(p) && p.y > ground(p.x,p.z)+.1 ? p : null; }, taken, 20).forEach(({p}) => littleFish(B, p, L, a+rnd(-.2,.2), c, WHITE)); }
  for (const c of B.empty()) littleFish(B, c.add(V(rnd(-.15,.15),rnd(-.2,.2),rnd(-.15,.15))), rnd(.15,.25), rnd(0,TAU), colr(), WHITE);
  for (let i=0;i<50;i++){ const p = free(.03); if (p) ball(B, p, rnd(.01,.035), C(.8,.93,1), 7, 5); }
  return [B.cut(), legoMat];
}

// ---------- Block world: mountains, a lake with a waterfall, a cave with ores and lava, trees, a house, animals, a floating island ----------
export function generateBlocks(){
  const B = meshBuilder(), N = 21, u = 2*CR/N, G = new Map(), K = (x,y,z) => (x*N+y)*N+z, inb = (...p) => p.every(v => v >= 0 && v < N), set = (x,y,z,m) => { if (inb(x,y,z)) G.set(K(x,y,z), m); }, get = (x,y,z) => inb(x,y,z) ? G.get(K(x,y,z)) : undefined, del = (x,y,z) => G.delete(K(x,y,z));
  const M = {grass:C(.36,.68,.24), dirt:C(.47,.32,.19), stone:C(.5,.5,.54), sand:C(.88,.8,.53), snow:C(.95,.96,1), water:C(.2,.48,.88), lava:C(1,.42,.05), wood:C(.42,.28,.15), birch:C(.86,.85,.8), leaf:C(.18,.5,.17), leaf2:C(.45,.65,.2), pine:C(.1,.36,.24), plank:C(.74,.55,.32), roof:C(.66,.22,.17), glass:C(.65,.85,.95), gold:C(1,.82,.2), gem:C(.2,.9,.9), ruby:C(.9,.12,.18), coal:C(.13,.13,.15), cloud:C(.97,.98,1), cobble:C(.38,.38,.42), autumn:C(.88,.45,.12), light:C(1,.9,.45)};
  const sx = pick([-1,1]), sz = pick([-1,1]), fx = x => sx > 0 ? x : N-1-x, fz = z => sz > 0 ? z : N-1-z, w = waves(4,1,.18,.5), mx = rnd(3,6), mz = rnd(3,6), lx = rnd(13,16), lz = rnd(4,8), sea = 6, top = rnd(9,11);
  const H = Array.from({length:N}, (_, x) => Array.from({length:N}, (_, z) => { const a = fx(x), b = fz(z), m = Math.hypot(a-mx,b-mz), l = Math.hypot(a-lx,(b-lz)*1.1); return Math.round(Math.max(2, Math.min(N-3, 7.2+w(a,b)*.75+top*Math.exp(-m*m/22)-6*Math.exp(-l*l/13)))); }));
  for (let x=0;x<N;x++) for (let z=0;z<N;z++){ const h = H[x][z]; for (let y=0;y<h;y++) set(x,y,z, y < h-3 || h > 12 && y < h-1 ? 'stone' : y < h-1 ? (h <= sea ? 'sand' : 'dirt') : h > 14 ? 'snow' : h > 12 ? 'stone' : h <= sea+(Math.random()<.4?1:0) ? 'sand' : 'grass'); for (let y=h;y<sea;y++) set(x,y,z,'water'); }
  for (let i=0;i<3;i++){ let p = [rnd(2,N-2), rnd(1.5,4.5), pick([0,N-1])], a = p[2] ? -Math.PI/2 : Math.PI/2; if (i === 1){ p = [p[2], p[1], p[0]]; a = p[0] ? Math.PI : 0; }                                                       // caves that open at the side faces
    for (let s=0;s<17;s++){ const r = rnd(1.1,2.1); for (let x=-2;x<=2;x++) for (let y=-2;y<=2;y++) for (let z=-2;z<=2;z++) if (x*x+y*y+z*z <= r*r){ const q = [Math.round(p[0])+x, Math.round(p[1])+y, Math.round(p[2])+z]; if (q[1] > 0 && inb(...q) && q[1] < H[q[0]][q[2]]-2 && !(H[q[0]][q[2]] <= sea+1)) q[1] === 1 ? set(...q,'lava') : del(...q); } a += rnd(-.5,.5); p[0] += Math.cos(a)*1.1; p[2] += Math.sin(a)*1.1; p[1] = Math.max(2, Math.min(5, p[1]+rnd(-.6,.6))); } }
  for (let i=0;i<34;i++){ let x = Math.random()*N|0, y = Math.random()*9|0, z = Math.random()*N|0; const o = pick(['gold','gem','ruby','coal','coal','coal']); for (let k=0;k<2+Math.random()*5;k++){ if (get(x,y,z) === 'stone') set(x,y,z,o); const d = pick([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]); x += d[0]; y += d[1]; z += d[2]; } }
  { let x = Math.round(mx+2), z = Math.round(mz); for (let i=0;i<N && x<lx;i++){ const X0 = fx(x), Z0 = fz(z), h = H[X0][Z0], h2 = H[fx(Math.min(N-1,x+1))][Z0]; if (h <= sea) break; set(X0,h-1,Z0,'water'); if (h2 < h) for (let y=Math.max(h2,sea);y<h;y++) set(fx(Math.min(N-1,x+1)),y,Z0,'water'); x++; if (Math.abs(lz-z) > .7 && Math.random() < .6){ z += Math.sign(lz-z); set(fx(x),H[fx(x)][fz(z)]-1,fz(z),'water'); } } }      // brook and waterfall
  const busy = [], ok = (x,z,r) => inb(x-r,z-r) && inb(x+r,z+r) && busy.every(o => Math.max(Math.abs(o[0]-x),Math.abs(o[1]-z)) > o[2]+r) && get(x,H[x][z]-1,z) === 'grass';
  for (let t=0;t<300;t++){ const x = 3+(Math.random()*(N-6)|0), z = 3+(Math.random()*(N-6)|0); if (!ok(x,z,3) && !(t > 200 && ok(x,z,2))) continue; const h = H[x][z]; busy.push([x,z,3]);                               // house
    for (let a=-2;a<=2;a++) for (let b=-2;b<=2;b++){ for (let y=H[x+a]?.[z+b] ?? h; y<h; y++) set(x+a,y,z+b,'cobble'); for (let y=h;y<h+7;y++) del(x+a,y,z+b); set(x+a,h-1,z+b,'cobble'); const e = Math.max(Math.abs(a),Math.abs(b)) === 2, c = Math.abs(a) === 2 && Math.abs(b) === 2; if (e) for (let y=0;y<3;y++) set(x+a,h+y,z+b, c ? 'wood' : y === 1 && (a === 0 || b === 0) ? 'glass' : 'plank'); }
    del(x+2,h,z); del(x+2,h+1,z); for (let l=0;l<3;l++) for (let a=-3;a<=3;a++) for (let b=-3+l;b<=3-l;b++) if (Math.abs(b) === 3-l || l === 2) set(x+a,h+2+l+(l?0:0),z+b,'roof'); for (let y=0;y<2;y++) for (const a of [-2,2]) for (let b=-1;b<=1;b++) if (y === 0 || !b) set(x+a,h+3+y,z+b,'plank'); for (let y=3;y<7;y++) set(x-1,h+y,z+1,'cobble'); break; }
  const tree = (x,z,kind) => { const h = H[x][z]; busy.push([x,z,1]); const T = {big:7,oak:4,birch:5,pine:6}[kind]+(Math.random()*2|0), L = kind === 'big' ? pick(['leaf','autumn']) : {oak:'leaf',birch:'leaf2',pine:'pine'}[kind], put = (a,y,b) => { if (!get(x+a,y,z+b)) set(x+a,y,z+b,L); };
    for (let y=0;y<T;y++) set(x,h+y,z, kind === 'birch' ? (Math.random()<.2 ? 'coal' : 'birch') : 'wood');
    if (kind === 'pine'){ for (let y=2;y<=T+1;y++){ const r = y > T-1 ? 0 : (T-y)%2 ? 1 : 2; for (let a=-r;a<=r;a++) for (let b=-r;b<=r;b++) if (Math.abs(a)+Math.abs(b) <= r+(r>1?0:0)) put(a,h+y,b); } }
    else { const R = kind === 'big' ? 3.4 : 1.9; for (let a=-3;a<=3;a++) for (let y=-3;y<=3;y++) for (let b=-3;b<=3;b++) if (a*a+y*y*1.5+b*b <= R*R*rnd(.8,1.05)) put(a,h+T+y-(kind==='big'?0:0),b); } };
  for (let t=0, big=0, n=0; t<260 && n<13; t++){ const x = 1+(Math.random()*(N-2)|0), z = 1+(Math.random()*(N-2)|0), k = !big ? 'big' : pick(['oak','oak','birch','pine','pine']); if (!ok(x,z,k === 'big' && t < 120 ? 2 : 1)) continue; if (k === 'big') big = 1; tree(x,z,k); n++; }
  { const x = Math.round(rnd(12,17)), z = Math.round(rnd(13,17)), y = N-6, X0 = fx(x), Z0 = fz(z); for (let a=-3;a<=3;a++) for (let b=-3;b<=3;b++) for (let c=0;c<4;c++) if (Math.hypot(a,b) <= 3.2-c*.95+rnd(-.3,.3)) set(X0+a,y-c,Z0+b, c ? c > 1 ? 'stone' : 'dirt' : 'grass'); for (let c=1;c<3;c++) set(X0,y+c,Z0,'wood'); for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++){ set(X0+a,y+3,Z0+b,'autumn'); if (!a || !b) set(X0+a,y+4,Z0+b,'autumn'); } for (let c=0;c<N;c++){ const Y0 = y-c; if (Y0 < H[Math.min(N-1,Math.max(0,X0+3))]?.[Z0] || Y0 < sea) break; if (X0+3 < N && !(get(X0+3,Y0,Z0) && c)) set(X0+3,Y0,Z0,'water'); } }      // floating island with a waterfall
  for (let i=0;i<6;i++){ const x = Math.random()*N|0, z = Math.random()*N|0, y = N-2-(Math.random()*3|0), a = 1+Math.random()*3|0, b = 1+Math.random()*2|0; for (let p=-a;p<=a;p++) for (let q=-b;q<=b;q++) if (Math.abs(p)+Math.abs(q) < a+b && inb(x+p,y,z+q) && !get(x+p,y,z+q) && !get(x+p,y-1,z+q)) set(x+p,y,z+q,'cloud'); }
  // the hidden inside of a column becomes one long block: solid when it is cut, but few triangles
  const D = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], seen = (x,y,z) => D.some(([a,b,c]) => !get(x+a,y+b,z+c)), put = (x,y,z,n,col) => box(B, -CR+(x+.5)*u, -CR+(y+n/2)*u, -CR+(z+.5)*u, u*.998, u*n*.9995, u*.998, col);
  for (let x=0;x<N;x++) for (let z=0;z<N;z++) for (let y=0;y<N;){ const m = get(x,y,z); if (!m){ y++; continue; } let n = 1; if (!seen(x,y,z)) while (y+n < N && get(x,y+n,z) === m && !seen(x,y+n,z)) n++; const c = M[m].clone().multiplyScalar(m === 'cloud' ? 1 : rnd(.88,1.07)); m === 'grass' && n === 1 ? (box(B, -CR+(x+.5)*u, -CR+(y+.36)*u, -CR+(z+.5)*u, u*.998, u*.72, u*.998, M.dirt), box(B, -CR+(x+.5)*u, -CR+(y+.86)*u, -CR+(z+.5)*u, u*.999, u*.28, u*.999, c)) : put(x,y,z,n,c); y += n; }
  const at = (x,z) => V(-CR+(x+.5)*u, -CR+H[x][z]*u, -CR+(z+.5)*u), beast = (p, a, s, body, head, legs) => { const q = rot(Y,a), b = (x,y,z,w,h,d,c) => { const o = V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p); box(B, o.x,o.y,o.z, w*s,h*s,d*s, c, q); }; b(0,.62,0,1,.55,.6,body); b(.62,.85,0,.42,.42,.42,head); for (const i of [-1,1]){ b(.35,.2,i*.18,.18,.4,.18,legs); b(-.35,.2,i*.18,.18,.4,.18,legs); b(.84,.92,i*.12,.03,.09,.09,BLACK); } };
  for (let t=0,n=0;t<200 && n<11;t++){ const x = Math.random()*N|0, z = Math.random()*N|0, h = H[x][z]; if (get(x,h-1,z) !== 'grass' || get(x,h,z) || get(x,h+1,z)) continue; n++; const [b,e,l] = pick([[C(.95,.95,.93),C(.85,.7,.6),C(.85,.7,.6)],[C(.95,.62,.64),C(.95,.62,.64),C(.9,.5,.54)],[C(.35,.22,.14),C(.9,.88,.85),C(.3,.2,.12)]]); beast(at(x,z), rnd(0,TAU), u*rnd(.75,1.25), b, e, l); }
  for (let t=0,n=0;t<200 && n<34;t++){ const x = Math.random()*N|0, z = Math.random()*N|0, h = H[x][z]; if (get(x,h-1,z) !== 'grass' || get(x,h,z)) continue; n++; const p = at(x,z), c = pick([C(.95,.2,.2),C(1,.85,.15),C(.95,.95,1),C(.6,.35,.9)]); box(B, p.x, p.y+u*.22, p.z, u*.08, u*.44, u*.08, C(.2,.5,.15)); box(B, p.x, p.y+u*.5, p.z, u*.26, u*.22, u*.26, c); }
  for (const c of B.empty()) for (const [a,b,k] of [[0,0,0],[1,0,0],[0,0,1],[-1,0,0],[0,1,0]]) box(B, c.x+a*u, c.y+b*u, c.z+k*u, u, u, u, M.cloud);
  return [B.cut(), legoMat];
}

// ---------- Pipe works: tanks, thick mains, medium pipes and thin wires that never touch, with valves, gauges and lamps ----------
export function generatePipeworks(){
  const B = meshBuilder(), N = 17, u = 2*CR/N, used = new Set(), K = p => (p[0]*N+p[1])*N+p[2], inb = p => p.every(v => v >= 0 && v < N), P = p => V(-CR+(p[0]+.5)*u, -CR+(p[1]+.5)*u, -CR+(p[2]+.5)*u), D = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], dv = d => V(...d), h0 = Math.random();
  const steel = C(.74,.77,.82), dark = C(.3,.32,.37), brass = hsl(.12,.7,.52), copper = hsl(.05,.62,.5), paint = () => pick([steel, copper, brass, hsl(h0,.75,.5), hsl(h0+.33,.7,.48), hsl(h0+.6,.75,.52), hsl(.99,.75,.48)]).clone().offsetHSL(0,0,rnd(-.05,.05));
  const disc = (c, d, r, t, col, seg = 16) => B.add(cylTpl(seg,false), c, to(d), [r,t,r], col), side = d => { const a = Math.abs(d.y) < .9 ? Y : X; const s = d.clone().cross(a).normalize(); return [s, d.clone().cross(s)]; };
  const flange = (c, d, r, col) => { disc(c, d, r*1.38, r*.42, col, r > .1 ? 18 : 10); const [a,b] = side(d), n = 6; if (r > .1) for (let i=0;i<n;i++){ const t = i/n*TAU; disc(c.clone().addScaledVector(a,Math.cos(t)*r*1.2).addScaledVector(b,Math.sin(t)*r*1.2), d, r*.09, r*.62, dark, 6); } };
  const gauge = (c, d, r) => { const [a,b] = side(d); disc(c, d, r, r*.5, brass, 22); disc(c.clone().addScaledVector(d,r*.24), d, r*.84, r*.1, WHITE, 22); const f = (x,y,h) => c.clone().addScaledVector(a,x*r).addScaledVector(b,y*r).addScaledVector(d,h*r); for (let i=0;i<9;i++){ const t = -2.3+i*.575; rod(B, cylTpl(4,false), f(Math.sin(t)*.6,Math.cos(t)*.6,.31), f(Math.sin(t)*.76,Math.cos(t)*.76,.31), r*.03, i > 6 ? C(.85,.1,.1) : BLACK); } const t = rnd(-2.2,2.2); rod(B, cylTpl(5,false), f(0,0,.34), f(Math.sin(t)*.62,Math.cos(t)*.62,.34), r*.045, C(.85,.1,.1)); disc(f(0,0,.34), d, r*.1, r*.1, BLACK, 8); };
  const wheel = (c, d, R, col) => { const [a,b] = side(d), f = t => c.clone().addScaledVector(a,Math.cos(t)*R).addScaledVector(b,Math.sin(t)*R); tube(B, Array.from({length:15},(_,i) => f(i/14*TAU)), () => R*.13, () => col, 5); for (let i=0;i<5;i++) rod(B, cylTpl(5,false), c, f(i/5*TAU), R*.08, col); ball(B, c, R*.2, col, 8, 6); };
  const block = (p, k, on) => { let ok = true; for (let x=-k[0];x<=k[0];x++) for (let y=-k[1];y<=k[1];y++) for (let z=-k[2];z<=k[2];z++){ const q = [p[0]+x,p[1]+y,p[2]+z]; if (on) used.add(K(q)); else if (!inb(q) || used.has(K(q))) ok = false; } return ok; };
  const ports = [];
  [[2,4],[2,3],[2,2],[1,3],[1,2],[1,1],[1,1]].forEach(([r,l]) => { for (let t=0;t<120;t++){ const ax = Math.random()*3|0, k = [r,r,r]; k[ax] = l; const p = [0,1,2].map(i => k[i]+(Math.random()*(N-2*k[i])|0)); if (!block(p,k.map(v => v),false)) continue; block(p,k,true);
    const d = V(ax===0?1:0,ax===1?1:0,ax===2?1:0), c = P(p), R = (r+.36)*u, L = Math.max(.05,(l-r)*2*u+u*.4), col = paint(), end = L/2, q = to(d); B.add(cylTpl(26,false), c, q, [R,L,R], col); for (const s of [-1,1]){ const e = c.clone().addScaledVector(d,s*end), S = l > r ? [R,R*.72,R] : [R,R,R]; ball(B, e, S, col, 26, 14, q); if (l > r) disc(e, d, R*1.05, u*.22, dark, 26); }
    if (l > r) for (let i=1;i<3;i++) disc(c.clone().addScaledVector(d,-end+L*i/3), d, R*1.025, u*.14, col.clone().multiplyScalar(.75), 26); const s = side(d), o = s[Math.random()*2|0].clone().multiplyScalar(pick([-1,1])), g = c.clone().addScaledVector(o,R+u*.12); if (r > 1) gauge(g, o, u*.95);
    for (const e of D){ const i = e.findIndex(v => v), a = p.map((v,j) => v+e[j]*(k[j]+1)); ports.push({a, d:e, c, w:r}); } break; } });
  const run = (k, r, maxLen, turn, look) => {                                // k: free cells kept on each side, r: radius
    let p, d, from = null, pt = null; for (let t=0;t<60;t++){ if (ports.length && Math.random() < .55){ pt = pick(ports); d = pt.d; p = pt.a.map((v,i) => v+d[i]*k); from = pt.c; } else { from = null; p = [0,1,2].map(() => k+(Math.random()*(N-2*k)|0)); d = pick(D); } if (block(p,[k,k,k],false)) break; p = null; } if (!p) return false;
    const path = [p], fresh = []; const mark = q => { for (let x=-k;x<=k;x++) for (let y=-k;y<=k;y++) for (let z=-k;z<=k;z++){ const i = K([q[0]+x,q[1]+y,q[2]+z]); if (!used.has(i)){ used.add(i); fresh.push(i); } } }; mark(p);
    const can = (q,e) => { const ax = e.findIndex(v => v), o = q.map((v,i) => v+e[i]*(k+1)), [i,j] = [0,1,2].filter(v => v !== ax); for (let a=-k;a<=k;a++) for (let b=-k;b<=k;b++){ const c = [...o]; c[i] += a; c[j] += b; if (!inb(c) || used.has(K(c))) return false; } return true; };
    for (let s=0, since=0;s<maxLen;s++){ let o = D.filter(e => can(p,e)); if (!o.length) break; if (!o.includes(d) || since > 2*k+1 && Math.random() < turn){ d = pick(o); since = 0; } since++; p = p.map((v,i) => v+d[i]); mark(p); path.push(p); }
    if (path.length < 4+2*k){ fresh.forEach(i => used.delete(i)); return false; }
    look(path.map(P), from, r); return true; };
  const corners = pts => pts.filter((p,i) => !i || i === pts.length-1 || pts[i-1].clone().add(pts[i+1]).multiplyScalar(.5).distanceTo(p) > 1e-4);
  const pipe = (pts, from, r) => { const col = paint(), fl = Math.random() < .5 ? dark : col.clone().multiplyScalar(.7), c = corners(from ? [from, ...pts] : pts), stripe = r > .1 && Math.random() < .5 ? WHITE : null;
    for (let i=1;i<c.length;i++){ const a = c[i-1], b = c[i], d = b.clone().sub(a), L = d.length(); d.normalize(); rod(B, cylTpl(r > .1 ? 18 : 9,false), a, b, r, col); if (i < c.length-1) r > .1 ? ball(B, b, r*1.12, col, 16, 10) : ball(B, b, r*1.12, col, 9, 6); if (L > r*5){ if (i > 1) flange(a.clone().addScaledVector(d,r*1.7), d, r, fl); if (i < c.length-1) flange(b.clone().addScaledVector(d,-r*1.7), d, r, fl); const m = a.clone().addScaledVector(d,L*.5), [s] = side(d);
        if (L > r*8){ const x = Math.random(); if (x < .35){ ball(B, m, r*1.5, fl, 11, 7); const t = m.clone().addScaledVector(s,r*2.5); rod(B, cylTpl(7,false), m, t, r*.25, steel); wheel(t, s, r*1.35, C(.85,.13,.12)); } else if (x < .55){ rod(B, cylTpl(7,false), m, m.clone().addScaledVector(s,r*1.9), r*.25, brass); gauge(m.clone().addScaledVector(s,r*2), s, r*1.05); } else if (stripe) for (const o of [-.6,0,.6]) disc(m.clone().addScaledVector(d,o*r*1.6), d, r*1.03, r*.35, stripe, 20); } } }
    for (const [e,f] of from ? [[c.at(-1),c.at(-2)]] : [[c[0],c[1]],[c.at(-1),c.at(-2)]]){ const d = e.clone().sub(f).normalize(); flange(e, d, r, fl); Math.random() < .5 ? ball(B, e.clone().addScaledVector(d,r*.2), r*.95, col, 10, 7) : disc(e.clone().addScaledVector(d,r*.24), d, r*.8, r*.1, BLACK, 16); } };
  const wire = (pts, from, r) => { const col = hsl(Math.random(),.85,.55), c = new THREE.CatmullRomCurve3(from ? [from, ...pts] : pts, false, 'centripetal'), n = pts.length*2; tube(B, Array.from({length:n+1},(_,i) => c.getPoint(i/n)), () => r, () => col, 5); const e = pts.at(-1), g = hsl(pick([.13,.98,.35,.55]),1,.62); ball(B, e, u*.36, g, 14, 10); disc(e.clone().add(V(0,-u*.3,0)), Y, u*.2, u*.3, dark, 10); };
  for (let i=0,n=0;i<60 && n<5;i++) if (run(1, u*rnd(.85,1.05), 26, .3, pipe)) n++;
  for (let i=0,n=0;i<90 && n<16;i++) if (run(0, u*rnd(.24,.36), 34, .3, pipe)) n++;
  for (let i=0,n=0;i<120 && n<20;i++) if (run(0, u*rnd(.07,.14), 26, .45, wire)) n++;
  for (const c of B.empty()){ gauge(c.clone().add(V(rnd(-.15,.15),rnd(-.15,.15),0)), Z, .2); rod(B, cylTpl(10,false), c.clone().add(V(-.45,-.2,-.1)), c.clone().add(V(.45,-.2,-.1)), .05, copper); }
  return [B.cut(), legoMat];
}

// ---------- Lego: a brick-built town on a base plate, with minifigures from tiny to giant, cars, trees and aircraft ----------
export function generateLegoScene(){
  const B = meshBuilder(), N = 18, u = 2*CR/N, bh = u*1.2, y0 = -CR, g = u*.03, L = {red:C(.8,.07,.06), yellow:C(.98,.78,.06), blue:C(.03,.3,.7), green:C(.12,.55,.2), lime:C(.6,.78,.12), white:C(.95,.95,.95), grey:C(.58,.6,.62), dark:C(.26,.28,.3), black:C(.06,.06,.08), orange:C(.98,.45,.05), brown:C(.36,.19,.1), tan:C(.86,.76,.55), azure:C(.2,.62,.88), pink:C(.95,.55,.72), glass:C(.55,.82,.95), water:C(.08,.42,.8), purple:C(.42,.2,.6)};
  const bright = ['red','yellow','blue','orange','azure','lime','white','pink','purple'], at = (i, l, k) => V(-CR+i*u, y0+u*.42+l*bh, -CR+k*u);
  const stud = (x, y, z, s, col, q) => B.add(cylTpl(12,false), V(x,y,z), q || QI, [s*.3,s*.2,s*.3], col);
  // bricks are laid like real ones: the picture is a grid of colours, equal neighbours are joined to 1x1 .. 2x4 bricks, every layer differently
  const G = new Map(), K = (i,l,k) => i*4096+l*64+k, inb = (i,k) => i >= 0 && k >= 0 && i < N && k < N, put = (i,l,k,c) => { if (inb(i,k) && l < 13) G.set(K(i,l,k), c); }, fill = (i,l,k,w,h,d,c) => { for (let a=0;a<w;a++) for (let b=0;b<h;b++) for (let e=0;e<d;e++) put(i+a,l+b,k+e, typeof c === 'function' ? c(a,b,e) : c); };
  const brick = (i, l, k, w, d, c) => { const p = at(i+w/2, l, k+d/2), col = L[c].clone().offsetHSL(0,0,rnd(-.015,.015)); box(B, p.x, p.y+bh/2, p.z, w*u-g, bh-g, d*u-g, col); for (let a=0;a<w;a++) for (let e=0;e<d;e++) if (!G.has(K(i+a,l+1,k+e)) && !cover.has(K(i+a,l+1,k+e))) stud(p.x+(a+.5-w/2)*u, p.y+bh+u*.08, p.z+(e+.5-d/2)*u, u, col); };
  const cover = new Set(), slopes = [], taken = [], river = rnd(4,N-5), road = Math.random() < .5;
  const spot = (w, d, m = 0) => { for (let t=0;t<200;t++){ const i = Math.random()*(N-w+1)|0, k = Math.random()*(N-d+1)|0; if (taken.every(([a,b,c,e]) => i >= a+c+m || a >= i+w+m || k >= b+e+m || b >= k+d+m)){ taken.push([i,k,w,d]); return [i,k]; } } return null; };
  const rz = Math.round(rnd(6,N-8)); taken.push([0,rz,N,3]);              // a road right across the plate
  const pond = waves(3,.8,.5,1.2), px = rnd(2,N-2), pz = rz > 8 ? rnd(1,rz-3) : rnd(rz+5,N-1);
  for (let i=0;i<N;i++) for (let k=0;k<N;k++){ const isRoad = k >= rz && k < rz+3, wet = !isRoad && Math.hypot((i-px)*.8,k-pz)+pond(i,k) < 2.6, c = isRoad ? L.dark : wet ? L.water : L.green; box(B, -CR+(i+.5)*u, y0+u*.2, -CR+(k+.5)*u, u, u*.4, u, c); if (wet) taken.push([i,k,1,1]); if (isRoad ? false : true) stud(-CR+(i+.5)*u, y0+u*.5, -CR+(k+.5)*u, u, c); if (isRoad && k === rz+1 && i%3 !== 2) box(B, -CR+(i+.5)*u, y0+u*.41, -CR+(k+.5)*u, u, u*.03, u*.16, L.white); }
  const wedge = (i, l, k, w, dir, c) => slopes.push(() => { const p = at(i, l, k), [dx,dz] = dir, P = (a, y, b) => dz ? V(p.x+a*u, p.y+y, p.z+(dz > 0 ? b : 1-b)*u) : V(p.x+(dx > 0 ? b : 1-b)*u, p.y+y, p.z+a*u); const e = .015; loft(B, [P(e,0,e),P(e,0,1-e),P(e,bh*.18,1-e),P(e,bh-g,e+.02)], [P(w-e,0,e),P(w-e,0,1-e),P(w-e,bh*.18,1-e),P(w-e,bh-g,e+.02)], L[c]); });
  const house = (w, d, floors) => { const s = spot(w+2, d+2); if (!s) return; const i = s[0]+1, k = s[1]+1, wall = pick(['yellow','white','tan','azure','pink','orange','red']), trim = pick(['white','red','blue','brown'].filter(c => c !== wall)), roof = pick(['red','dark','brown','blue','green'].filter(c => c !== wall)), H = floors*3, door = 1+(Math.random()*(w-2)|0);
    fill(i,0,k,w,H,d,(a,b,e) => { const edge = a === 0 || e === 0 || a === w-1 || e === d-1, cor = (a === 0 || a === w-1) && (e === 0 || e === d-1); if (!edge) return b%3 === 2 ? trim : 'tan'; if (cor) return trim; if (e === d-1 && a === door && b < 2) return 'brown'; return b%3 === 1 && (a+e)%2 === 0 ? 'glass' : b%3 === 2 && floors > 1 ? trim : wall; });
    const D = Math.ceil((d+2)/2); for (let r=0;r<D;r++){ const lo = k-1+r, hi = k+d-r; if (lo > hi) break; if (lo === hi){ fill(i,H+r,lo,w,1,1,roof); break; } wedge(i-.0, H+r, lo, w, [0,-1], roof); wedge(i, H+r, hi, w, [0,1], roof); for (let e=lo+1;e<hi;e++) fill(i,H+r,e,w,1,1,(a) => a === 0 || a === w-1 ? wall : roof); for (let a=0;a<w;a++) for (const e of [lo,hi]) cover.add(K(i+a,H+r,e)); }
    const ch = [i+w-2, k+1]; fill(ch[0],H,ch[1],1,D+1,1,'dark'); };
  const tower = (w, H) => { const s = spot(w, w, 1); if (!s) return; const cs = [pick(bright),pick(bright),'white'], [i,k] = s; fill(i,0,k,w,H,w,(a,b,e) => { const edge = a === 0 || e === 0 || a === w-1 || e === w-1; return b%2 && edge && (a+e)%2 ? 'glass' : cs[(b/2|0)%3]; }); for (let a=0;a<w;a++) for (let e=0;e<w;e++) if ((a === 0 || e === 0 || a === w-1 || e === w-1) && (a+e)%2 === 0) put(i+a,H,k+e,cs[0]); const p = at(i+w/2,H,k+w/2); slopes.push(() => { cyl(B, p.x, p.y+bh, p.z, u*.12, bh*2.2, L.grey, 8); const f = pick(['red','yellow','blue']); box(B, p.x+u*.62, p.y+bh*1.75, p.z, u*1.2, bh*.65, u*.1, L[f]); }); };
  // a minifigure; s = size of one stud on its scale
  const figure = (p, s, a) => { const q = rot(Y,a), f = (x,y,z) => V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p), bx = (x,y,z,w,h,d,c,r) => B.add(boxTpl(), f(x,y,z), r ? q.clone().multiply(r) : q, [w*s,h*s,d*s], c), cy = (x,y,z,r,h,c,seg = 20) => B.add(cylTpl(seg,false), f(x,y,z), q, [r*s,h*s,r*s], c), shirt = L[pick(bright)], legs = L[pick(['blue','black','grey','red','brown','green'])], skin = L.yellow, walk = rnd(0,.45);
    for (const k of [-1,1]){ const r = rot(X,k*walk), o = V(0,-.62,0).applyQuaternion(r); bx(k*.41, 1.5+o.y, o.z, .74, 1.3, .7, legs, r); const e = V(0,-1.22,.12).applyQuaternion(r); bx(k*.41, 1.5+e.y, e.z, .74, .3, 1, legs, r); } bx(0,1.62,0,1.62,.32,.72,legs);
    loft(B, [f(-.84,1.8,-.38),f(.84,1.8,-.38),f(.84,1.8,.38),f(-.84,1.8,.38)], [f(-.62,3.25,-.36),f(.62,3.25,-.36),f(.62,3.25,.36),f(-.62,3.25,.36)], shirt); bx(0,2.5,.385,.12,1.3,.02,L.white); for (const y of [2.1,2.5,2.9]) cy(.2,y,.38,.05,.05,L.white,8);
    for (const k of [-1,1]){ const up = Math.random() < .35 ? 1 : 0, S = [k*.72,3.02,0], E = up ? [k*1.12,3.6,.25] : [k*1.05,2.35,.2], H = up ? [k*1.15,4.25,.35] : [k*1.08,1.95,.62]; tube(B, [f(...S),f(...E),f(...H)], () => s*.23, () => shirt, 9); const d = f(...H).sub(f(...E)).normalize(); B.add(cylTpl(12,false), f(...H).addScaledVector(d,s*.2), to(d), [s*.2,s*.34,s*.2], skin); }
    cy(0,3.32,0,.3,.2,skin); cy(0,3.92,0,.62,1.02,skin,24); for (const k of [-1,1]) ball(B, f(k*.2,4.05,.58), s*.075, L.black, 8, 6); tube(B, [-1,-.6,-.2,.2,.6,1].map(t => f(t*.26,3.72+.12*t*t-.03,.61-.05*t*t)), () => s*.035, () => L.black, 5);
    const hat = Math.random()*4|0, hc = L[pick(['brown','black','red','orange','blue'])]; if (hat === 0){ ball(B, f(0,4.35,-.04), [s*.74,s*.5,s*.74], hc, 20, 12, q); bx(0,4.32,.62,1.1,.1,.6,hc); } else if (hat === 1){ ball(B, f(0,4.28,-.1), [s*.78,s*.52,s*.72], hc, 18, 11, q); bx(0,3.85,-.52,1.2,.95,.32,hc); } else if (hat === 2){ cy(0,4.48,0,.95,.12,hc,24); cy(0,4.85,0,.58,.7,hc,22); } else { cy(0,4.5,0,.32,.2,skin); } };
  const car = (i, k, a, s, big) => { const p = V(-CR+i*u, y0+u*.42, -CR+k*u), q = rot(Y,a), c = L[pick(['red','blue','yellow','lime','orange'])], b = (x,y,z,w,h,d,col) => B.add(boxTpl(), V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p), q, [w*s,h*s,d*s], col), st = (x,y,z) => { const o = V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p); stud(o.x,o.y,o.z,s,c); };
    b(0,.55,0,big ? 6 : 4,.4,1.9,L.dark); if (big){ b(-1,1.7,0,3.9,1.9,1.95,L.white); b(2.1,1.3,0,1.7,1.1,1.95,c); b(2.2,2.1,0,1.2,.6,1.8,L.glass); for (let x=-2.5;x<1;x++) for (const z of [-.5,.5]) st(x,2.75,z); } else { b(0,.95,0,4,.5,1.95,c); b(-.2,1.5,0,1.7,.65,1.7,L.glass); b(-.2,1.9,0,1.8,.2,1.85,c); for (const x of [-1.5,1.5]) for (const z of [-.5,.5]) st(x,1.3,z); for (const z of [-.5,.5]) st(-.2,2.1,z); }
    const X0 = big ? 2.1 : 1.25; for (const x of [-X0,X0]) for (const z of [-1,1]){ const o = V(x,.45,z*.98).multiplyScalar(s).applyQuaternion(q).add(p), r = q.clone().multiply(rot(X,Math.PI/2)); B.add(cylTpl(18,false), o, r, [s*.48,s*.36,s*.48], L.black); B.add(cylTpl(12,false), o, r, [s*.24,s*.42,s*.24], L.grey); } for (const z of [-.6,.6]) b(big ? 3 : 2.02,.95,z,.08,.25,.3,L.yellow); };
  const gs = rnd(.24,.29), gi = spot(4,4) || [0,0]; figure(V(-CR+(gi[0]+2)*u, y0+u*.42, -CR+(gi[1]+2)*u), gs*1.45, rnd(-.7,.7));                  // the giant
  house(6,5,pick([1,2])); tower(3,pick([7,8,9])); house(5,4,1); tower(2,pick([5,6])); house(4,3,pick([1,2])); house(4,3,1);
  for (let t=0;t<7;t++){ const s = spot(2,2); if (!s) break; const p = at(s[0]+1,0,s[1]+1), h = rnd(.8,1.8); if (Math.random() < .5){ cyl(B, p.x,p.y+u*.3*h,p.z,u*.2,u*.6*h,L.brown,10); for (let r=0;r<4;r++) cone(B, p.x,p.y+u*(.9+r*.75)*h,p.z,u*(1.05-r*.22),u*1.1*h,L.green,14); } else { cyl(B, p.x,p.y+u*.6*h,p.z,u*.24,u*1.2*h,L.brown,10); for (const [a,b,c,w] of [[0,0,0,2],[0,1,0,1.6],[0,-.0,0,1]]) box(B, p.x+a, p.y+u*1.2*h+bh*(b+.5), p.z+c, w*u-g, bh-g, w*u-g, pick([L.green,L.lime])); stud(p.x,p.y+u*1.2*h+bh*2+u*.08,p.z,u,L.lime); } }
  car(rnd(3,6), rz+1.5, 0, u*.8, true); car(rnd(11,15), rz+1.5, Math.PI, u*.8, false);
  for (let t=0;t<9;t++){ const s = spot(1,1); if (s) figure(V(-CR+(s[0]+.5)*u, y0+u*.42, -CR+(s[1]+.5)*u), u*rnd(.27,.42), rnd(0,TAU)); }
  for (let l=0;l<14;l++) for (let i=0;i<N;i++) for (let k=0;k<N;k++){ const c = G.get(K(i,l,k)); if (!c || c[0] === '*') continue; let best = [1,1]; const opts = [[2,4],[4,2],[2,3],[3,2],[2,2],[1,4],[4,1],[1,3],[3,1],[1,2],[2,1]].filter((_, j) => (j+l+i*3+k)%3 !== 0); for (const [w,d] of opts){ let ok = true; for (let a=0;a<w && ok;a++) for (let e=0;e<d;e++) if (!inb(i+a,k+e) || G.get(K(i+a,l,k+e)) !== c){ ok = false; break; } if (ok){ best = [w,d]; break; } } brick(i,l,k,...best,c); for (let a=0;a<best[0];a++) for (let e=0;e<best[1];e++) G.set(K(i+a,l,k+e),'*'); }
  slopes.forEach(f => f());
  const plane = (p, s, a) => { const q = rot(Y,a).multiply(rot(Z,rnd(-.15,.2))).multiply(rot(X,rnd(-.25,.25))), c = L[pick(['red','yellow','blue','orange'])], b = (x,y,z,w,h,d,col) => B.add(boxTpl(), V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p), q, [w*s,h*s,d*s], col), st = (x,y,z,col) => { const o = V(x,y,z).multiplyScalar(s).applyQuaternion(q).add(p); stud(o.x,o.y,o.z,s,col,q); }; b(0,0,0,7,1,1.9,c); b(-3.6,.2,0,1.6,.6,.95,c); b(1.2,.8,0,1.6,.65,1.5,L.glass); b(.4,.62,0,1.95,.35,9,L.white); for (let z=-4;z<=4;z++) if (Math.abs(z) > .9) for (const x of [-.1,.9]) st(x,.88,z,L.white); b(-3.8,1.2,0,1,1.6,.4,L.white); b(-3.8,.6,0,.9,.25,3.6,c); st(-1.5,.6,.45,c); st(-1.5,.6,-.45,c); st(-2.5,.6,.45,c); st(-2.5,.6,-.45,c); b(3.65,0,0,.35,.4,.4,L.black); b(3.85,0,0,.12,3,.28,L.grey); b(3.85,0,0,.12,.28,3,L.grey); };
  plane(V(rnd(-.5,.5), CR-rnd(.3,.5), rnd(-.5,.5)), rnd(.14,.18), rnd(0,TAU)); plane(V(pick([-1,1])*rnd(.9,1.2), CR-rnd(.7,.9), rnd(-1.1,1.1)), rnd(.06,.09), rnd(0,TAU));
  const cloudB = (c, s) => { for (const [x,y,z,w,d] of [[0,0,0,4,2],[1,1,.0,2,2],[-1.5,0,1,2,2],[1.5,0,-1,3,2]]){ box(B, c.x+x*s, c.y+y*s*1.2, c.z+z*s, w*s-g, s*1.2-g, d*s-g, L.white); for (let a=0;a<w;a++) for (let e=0;e<d;e++) stud(c.x+(x+a+.5-w/2)*s, c.y+(y+.5)*s*1.2+s*.08, c.z+(z+e+.5-d/2)*s, s, L.white); } };
  for (const c of B.empty()) cloudB(c.add(V(rnd(-.15,.15),rnd(-.1,.25),rnd(-.15,.15))), rnd(.1,.17));
  return [B.cut(), legoMat];
}

// ---------- Molecules: a football molecule, a carbon tube, DNA, a folded protein, a salt crystal, rings, chains, water ----------
export function generateMolecules(){
  const B = meshBuilder(), E = {C:[C(.36,.41,.5),1], H:[C(.93,.94,.96),.62], O:[C(.88,.1,.1),.92], N:[C(.18,.32,.9),.95], S:[C(.95,.8,.15),1.15], P:[C(.98,.5,.1),1.15], Cl:[C(.25,.8,.3),1.15], Na:[C(.62,.4,.9),1.05]}, taken = [];
  // atoms: [element, position], bonds: pairs; drawn with half the bond in the colour of each end
  const draw = (atoms, bonds, o, q, s, thick = 1) => { const W = p => p.clone().multiplyScalar(s).applyQuaternion(q).add(o), sg = Math.min(8, bonds.length > 150 ? 5 : s > .1 ? 8 : 5); atoms.forEach(([e,p]) => { const r = s*.36*E[e][1]*thick, n = Math.max(7, Math.min(18, Math.round(r*190))); ball(B, W(p), r, E[e][0], n, Math.round(n*.65)); }); bonds.forEach(([a,b,dbl]) => { const A = W(atoms[a][1]), Z0 = W(atoms[b][1]), M = A.clone().lerp(Z0,.5), off = dbl ? V(0,0,1).applyQuaternion(q).multiplyScalar(s*.13) : null; for (const k of dbl ? [-1,1] : [0]){ const d = off ? off.clone().multiplyScalar(k) : V(0,0,0), r = s*(dbl ? .075 : .12); rod(B, cylTpl(sg,false), A.clone().add(d), M.clone().add(d), r, E[atoms[a][0]][0]); rod(B, cylTpl(sg,false), M.clone().add(d), Z0.clone().add(d), r, E[atoms[b][0]][0]); } }); };
  const spin = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0,TAU),rnd(0,TAU),rnd(0,TAU))), near = (at, d) => { const b = []; for (let i=0;i<at.length;i++) for (let j=i+1;j<at.length;j++) if (at[i][1].distanceTo(at[j][1]) < d) b.push([i,j]); return b; };
  const inside = r => V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(CR-r*.8), place = r => { for (let t=0;t<400;t++){ const p = inside(r); if (taken.every(o => o.p.distanceTo(p) > o.r+r)){ taken.push({p,r}); return p; } } return null; };
  const helix = (n, f) => { const c = new THREE.CatmullRomCurve3(f), F = c.computeFrenetFrames(n); return Array.from({length:n+1}, (_, i) => ({p:c.getPointAt(i/n), a:F.normals[i], b:F.binormals[i]})); }, block = (list, r) => list.forEach(({p}, i) => { if (i%4 === 0) taken.push({p, r}); });
  { const s = pick([-1,1]), h = helix(64, [V(-CR-.1,s*rnd(.5,1.1),rnd(-1,-.4)), V(-.5,s*rnd(.7,1.1),rnd(-.9,-.3)), V(.5,s*rnd(.4,1),rnd(-1.1,-.4)), V(CR+.1,s*rnd(-.1,.5),rnd(-1,-.5))]), R = .27, A = (i, o) => { const a = i*.42+o, f = h[i]; return f.p.clone().addScaledVector(f.a,Math.cos(a)*R).addScaledVector(f.b,Math.sin(a)*R); }, s1 = C(.95,.5,.15), s2 = C(.2,.6,.9), base = [[C(.85,.2,.25),C(.25,.7,.35)],[C(.95,.8,.2),C(.3,.4,.9)]];        // DNA
    for (const [o,c] of [[0,s1],[2.4,s2]]) tube(B, h.map((_, i) => A(i,o)), () => .045, () => c, 9); for (let i=1;i<64;i+=2){ const a = A(i,0), b = A(i,2.4), m = a.clone().lerp(b,.5), [x,y] = pick(base).slice().sort(() => Math.random()-.5); rod(B, cylTpl(8,false), a, m, .028, x); rod(B, cylTpl(8,false), m, b, .028, y); } block(h, .33); }
  { const p = place(.66) || V(0,0,0), t = (1+Math.sqrt(5))/2, ico = []; for (const a of [-1,1]) for (const b of [-t,t]) ico.push(V(0,a,b),V(a,b,0),V(b,0,a)); const at = []; for (const a of ico) for (const b of ico) if (a !== b && a.distanceTo(b) < 2.01) at.push(['C', a.clone().lerp(b,1/3)]); draw(at, near(at,.68), p, spin(), .23, .62); ball(B, p, .1, E.N[0], 16, 11); }                                                 // C60 with an atom inside
  { const n = 9, R = 1.44*n*Math.sqrt(3)/TAU, at = [], L = 16, r = .115; for (let k=0;k<L;k++) for (let i=0;i<n;i++) for (const [da,dz] of [[0,0],[.5,.5]]){ const a = (i+da+(k%2)*.5)/n*TAU, z = (k+dz*.667)*1.5*1.0; at.push(['C', V(Math.cos(a)*R*.62, (z-L*.75)*.66, Math.sin(a)*R*.62)]); } const d = V(rnd(-.4,.4),1,rnd(-.4,.4)).normalize(); let best = null; for (let t=0;t<200;t++){ const o = V(rnd(-1,1),0,rnd(-1,1)).multiplyScalar(1.05), q = [-.9,-.45,0,.45,.9].map(k => o.clone().addScaledVector(d,k)), m = Math.min(...q.flatMap(p => taken.map(o => o.p.distanceTo(p)-o.r))); if (!best || m > best.m) best = {m, o, q}; } best.q.forEach(p => taken.push({p, r:.3})); const min = Math.min(...at.slice(1).map(a => a[1].distanceTo(at[0][1]))); draw(at, near(at,min*1.25), best.o, to(d), r*1.25, .7); }      // carbon tube
  { const pts = []; let p = place(.34) || V(.8,-.8,.8); for (let i=0;i<9;i++){ pts.push(p.clone()); for (let t=0;t<60;t++){ const q = p.clone().add(V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(rnd(.35,.7))); if (Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z)) < CR-.2 && (t > 45 || taken.every(o => o.p.distanceTo(q) > o.r+.1))){ p = q; break; } } }      // protein: coils and loops in rainbow colours
    const n = 260, c = new THREE.CatmullRomCurve3(pts), F = c.computeFrenetFrames(n), h0 = Math.random(), P = Array.from({length:n+1}, (_, i) => { const u = i/n, k = Math.max(0,Math.min(1,Math.sin(u*TAU*3.5)*3+.6)), a = i*.42; return c.getPointAt(u).addScaledVector(F.normals[i],Math.cos(a)*.13*k).addScaledVector(F.binormals[i],Math.sin(a)*.13*k); }); tube(B, P, u => .042+.02*Math.sin(u*TAU*3.5), u => hsl(h0+u*.8,.8,.52), 7); P.forEach((p, i) => { if (i%10 === 0) taken.push({p, r:.12}); }); }
  { const r = rnd(.42,.54), p = place(r); if (p){ const at = [], m = 4; for (let x=0;x<m;x++) for (let y=0;y<m;y++) for (let z=0;z<m;z++) at.push([(x+y+z)%2 ? 'Na' : 'Cl', V(x-1.5,y-1.5,z-1.5)]); draw(at, near(at,1.01), p, spin(), r/2.6, 1.05); } }                                                                                    // salt
  const organic = (rings, chain) => { const at = [], bo = [], hex = []; let c = V(0,0,0); const add = (e, p) => { const j = at.findIndex(a => a[1].distanceTo(p) < .3); if (j >= 0) return j; at.push([e,p]); return at.length-1; }; const dirs = [0,1,2,3,4,5].map(i => V(Math.cos(i*TAU/6+TAU/12),Math.sin(i*TAU/6+TAU/12),0));
    for (let r=0;r<rings;r++){ const id = Array.from({length:6}, (_, i) => add(Math.random() < .14 ? 'N' : 'C', c.clone().add(V(Math.cos(i*TAU/6),Math.sin(i*TAU/6),0)))); id.forEach((a, i) => { const b = id[(i+1)%6]; if (!bo.some(([x,y]) => x === a && y === b || x === b && y === a)) bo.push([a,b,i%2 === 0]); }); hex.push(c.clone()); for (let t=0;t<20;t++){ const e = c.clone().addScaledVector(pick(dirs),Math.sqrt(3)); if (hex.every(h => h.distanceTo(e) > .5)){ c = e; break; } } }
    if (!rings) at.push(['C',V(0,0,0)]); let from = rings ? at.length-1 : 0; const out = at[from][1].clone().sub(hex.at(-1) || V(-1,0,0)).normalize(); let d = rings ? out : V(1,0,0); for (let i=0;i<chain;i++){ const p = at[from][1].clone().add(d); if (at.some(a => a[1].distanceTo(p) < .6)) break; at.push([pick(['C','C','C','O','N','S']), p]); bo.push([from,at.length-1]); from = at.length-1; d = d.clone().applyAxisAngle(V(0,0,1),(i%2 ? 1 : -1)*1.05).add(V(0,0,rnd(-.3,.3))).normalize(); }
    const heavy = at.length; for (let i=0;i<heavy;i++){ const n = bo.filter(b => b[0] === i || b[1] === i).map(b => at[b[0] === i ? b[1] : b[0]][1].clone().sub(at[i][1])), free = ({C:3,N:3,O:2,S:2}[at[i][0]] || 1)-n.length + (at[i][0] === 'C' && !rings ? 1 : 0); for (let k=0;k<free;k++){ let best = null; for (let t=0;t<30;t++){ const e = V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize(), m = Math.min(9,...n.map(o => o.clone().normalize().distanceTo(e))); if (!best || m > best.m) best = {m,e}; } n.push(best.e); at.push(['H', at[i][1].clone().addScaledVector(best.e,.72)]); bo.push([i,at.length-1]); } }
    const mid = at.reduce((s,a) => s.add(a[1]), V(0,0,0)).multiplyScalar(1/at.length); at.forEach(a => a[1].sub(mid)); return [at, bo, Math.max(...at.map(a => a[1].length()))+.4]; };
  for (let i=0;i<26;i++){ const R = .74*Math.pow(.17/.74, i/25)*rnd(.92,1.08), p = place(R*.86); if (!p) continue; const [at,bo,r] = i < 10 ? organic(1+(Math.random()*3|0), Math.random()*4|0) : organic(Math.random() < .4 ? 1 : 0, 1+(Math.random()*4|0)); draw(at, bo, p, spin(), R/r); }
  const water = [[['O',V(0,0,0)],['H',V(.75,.5,0)],['H',V(-.75,.5,0)]],[[0,1],[0,2]]]; for (let i=0;i<46;i++){ const r = rnd(.06,.17), p = place(r); if (p) draw(...water, p, spin(), r*.85, 1.25); }
  for (const c of B.empty()){ const [at,bo,r] = organic(2,3); draw(at, bo, c, spin(), .4/r); }
  return [B.cut(), beadMat];
}
