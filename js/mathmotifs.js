// Mathematical motifs: fractals, space-filling curves, knots and pipes. Built for the SOLVED cube, cut into 27 cells by B.cut().
import * as THREE from 'three';
import { CR } from './consts.js';
import { makePattern, meshBuilder, boxTpl, cylTpl, sphereTpl, rnd, QI, legoMat, beadMat, gemMat } from './motifs.js';

const Y = new THREE.Vector3(0,1,0);
// a tube segment from a to b (round joints are added by the caller)
export function rod(B, cyl, a, b, r, col){
  const d = b.clone().sub(a), len = d.length();
  B.add(cyl, a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), [r, len, r], col);
}
const rainbow = t => new THREE.Color().setHSL(((t*.85)%1+1)%1, .78, .52);

// 3D Hilbert curve (Skilling's algorithm): one thread through all 8x8x8 points, rainbow along its length
export function hilbert3(b){
  const n = 3, N = 1 << b, out = [];
  for (let h=0;h<N*N*N;h++){
    const X = [0,0,0];
    for (let i=0;i<b;i++) for (let j=0;j<n;j++) X[j] |= ((h >> (3*(b-1-i) + (2-j))) & 1) << (b-1-i);
    let t = X[n-1] >> 1;
    for (let i=n-1;i>0;i--) X[i] ^= X[i-1];
    X[0] ^= t;
    for (let Q=2; Q!==(2<<(b-1)); Q<<=1){
      const P = Q-1;
      for (let i=n-1;i>=0;i--){
        if (X[i] & Q) X[0] ^= P; else { t = (X[0]^X[i]) & P; X[0] ^= t; X[i] ^= t; }
      }
    }
    out.push(X);
  }
  return out;
}
export function generateHilbert(){
  const B = meshBuilder(), cyl = cylTpl(10, false), ball = sphereTpl(10, 7), b = 3, N = 1 << b, u = 2*CR/N;
  const pts = hilbert3(b).map(p => new THREE.Vector3(-CR+(p[0]+.5)*u, -CR+(p[1]+.5)*u, -CR+(p[2]+.5)*u));
  const r = u*.27, h0 = Math.random();
  pts.forEach((p, i) => {
    const col = rainbow(h0 + i/pts.length);
    B.add(ball, p, QI, [r*1.12, r*1.12, r*1.12], col);
    if (i) rod(B, cyl, pts[i-1], p, r, col);
  });
  return [B.cut(), beadMat];
}

// Torus knot (p,q) as a thick rainbow tube
export function generateKnot(){
  const B = meshBuilder(), cyl = cylTpl(12, false), ball = sphereTpl(12, 8);
  const [p, q] = [[2,3],[2,5],[3,4],[3,5]][Math.random()*4|0], SEG = 260, h0 = Math.random(), K = CR*.86/3;
  const pt = t => { const R = 2 + Math.cos(q*t); return new THREE.Vector3(R*Math.cos(p*t), -2.3*Math.sin(q*t), R*Math.sin(p*t)).multiplyScalar(K); };
  const pts = Array.from({length:SEG+1}, (_,i) => pt(i/SEG*2*Math.PI));
  const r = CR*.13;
  pts.forEach((c, i) => {
    const col = rainbow(h0 + i/SEG);
    B.add(ball, c, QI, [r*1.02, r*1.02, r*1.02], col);
    if (i) rod(B, cyl, pts[i-1], c, r, col);
  });
  // a thin thread winds around the thick one, in the opposite colour, with pearls of very different size
  const W = 24 + (Math.random()*14|0), M = 620, thin = cylTpl(6, false), th = r*.2, pearl = sphereTpl(10, 7); let last = null;
  for (let i=0;i<=M;i++){
    const t = i/M*2*Math.PI, c = pt(t), d = pt(t+.01).sub(c).normalize(), e1 = new THREE.Vector3(0,1,0).cross(d).normalize(), e2 = d.clone().cross(e1), a = t*W;
    const x = c.addScaledVector(e1, Math.cos(a)*r*1.5).addScaledVector(e2, Math.sin(a)*r*1.5), col = rainbow(h0 + .5 + i/M);
    if (last) rod(B, thin, last, x, th, col); last = x;
    if (i % 9 === 0){ const pr = r*(.24+.5*Math.pow(Math.random(),3)); B.add(pearl, x, QI, [pr,pr,pr], i % 27 ? new THREE.Color(.96,.94,.9) : new THREE.Color(.95,.75,.3)); }
  }
  for (const c of B.empty()) for (let k=0;k<4;k++){ const pr = r*(.3+.8*Math.random()*Math.random()), o = () => (Math.random()-.5)*.7; B.add(pearl, new THREE.Vector3(c.x+o(), c.y+o(), c.z+o()), QI, [pr,pr,pr], rainbow(Math.random())); }
  return [B.cut(), beadMat];
}

// Pipe puzzle: self-avoiding pipes through a 6x6x6 grid, every pipe its own colour, round joints
export function generatePipes(){
  const B = meshBuilder(), cyl = cylTpl(12, false), ball = sphereTpl(12, 8), N = 6, u = 2*CR/N, r = u*.2;
  const used = new Set(), key = (x,y,z) => x+','+y+','+z, inb = v => v.every(a => a >= 0 && a < N);
  const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const pos = v => new THREE.Vector3(-CR+(v[0]+.5)*u, -CR+(v[1]+.5)*u, -CR+(v[2]+.5)*u);
  const h0 = Math.random(); let pipes = 0;
  for (let tries=0; tries<400 && pipes<9; tries++){
    const s = [0,0,0].map(() => Math.random()*N|0); if (used.has(key(...s))) continue;
    const path = [s]; used.add(key(...s));
    let cur = s, dir = dirs[Math.random()*6|0];
    for (let step=0; step<30; step++){
      const opts = dirs.filter(d => { const n = cur.map((a,i) => a+d[i]); return inb(n) && !used.has(key(...n)); });
      if (!opts.length) break;
      const keepGo = opts.find(d => d === dir);
      dir = keepGo && Math.random() < .55 ? keepGo : opts[Math.random()*opts.length|0];
      cur = cur.map((a,i) => a+dir[i]); used.add(key(...cur)); path.push(cur);
    }
    if (path.length < 5){ path.forEach(p => used.delete(key(...p))); continue; }
    const col = rainbow(h0 + pipes/9 + rnd(-.02,.02)); pipes++;
    path.forEach((p, i) => {
      const c = pos(p), end = i === 0 || i === path.length-1;
      B.add(ball, c, QI, end ? [r*1.5, r*1.5, r*1.5] : [r*1.18, r*1.18, r*1.18], end ? col.clone().offsetHSL(0, 0, .12) : col);
      if (i) rod(B, cyl, pos(path[i-1]), c, r, col);
    });
  }
  return [B.cut(), legoMat];
}

// Coral reef: branching corals growing up from the sea floor, every colony in its own colour, round tips
export function generateCoral(){
  const colorAt = makePattern(), B = meshBuilder(), cyl = cylTpl(8, false), ball = sphereTpl(8, 6), lim = CR*.96;
  const inside = p => Math.abs(p.x) < lim && Math.abs(p.y) < lim && Math.abs(p.z) < lim;
  const grow = (p, dir, len, r, depth, col) => {
    const q = p.clone().addScaledVector(dir, len);
    if (!inside(q)) return;
    rod(B, cyl, p, q, r, col);
    B.add(ball, q, QI, [r*1.15, r*1.15, r*1.15], depth === 0 ? col.clone().offsetHSL(0, 0, .15) : col);
    if (depth === 0) return;
    const kids = Math.random() < .35 ? 3 : 2;
    for (let k=0;k<kids;k++){
      const nd = dir.clone().add(new THREE.Vector3(rnd(-.8,.8), rnd(.1,.7), rnd(-.8,.8))).normalize();
      grow(q, nd, len*rnd(.8,.95), r*.82, depth-1, col);
    }
  };
  const NG = 5, sp = 2*CR/NG;
  for (let a=0;a<NG;a++) for (let b=0;b<NG;b++){
    const p = new THREE.Vector3(-CR+(a+.5)*sp+rnd(-.12,.12), -CR+.05, -CR+(b+.5)*sp+rnd(-.12,.12));
    const col = colorAt(p).clone().offsetHSL(rnd(-.06,.06), .1, 0);
    B.add(ball, p, QI, [.2, .1, .2], col.clone().offsetHSL(0, 0, -.1));      // base
    grow(p, new THREE.Vector3(rnd(-.15,.15), 1, rnd(-.15,.15)).normalize(), rnd(.8,.95), .13, 5, col);
  }
  return [B.cut(), beadMat];
}

// Diamond lattice: carbon atoms (balls) and their bonds, 2 x 2 x 2 unit cells, coloured by position
export function generateLattice(){
  const colorAt = makePattern(), B = meshBuilder(), cyl = cylTpl(10, false), ball = sphereTpl(14, 10);
  const S = CR*.9/1, pts = [];                                   // unit cells of size 1 -> a 2 x 2 x 2 block spanning [0,2]
  const base = [[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
  for (let x=0;x<=2;x++) for (let y=0;y<=2;y++) for (let z=0;z<=2;z++) for (const b of base) for (const sh of [0,.25]){
    const p = [x+b[0]+sh, y+b[1]+sh, z+b[2]+sh];
    if (p.every(v => v <= 2.0001) && !pts.some(q => q.every((v,k) => Math.abs(v-p[k]) < 1e-6))) pts.push(p);
  }
  const W = p => new THREE.Vector3(p[0]-1, p[1]-1, p[2]-1).multiplyScalar(S);
  const bond = Math.sqrt(3)/4, r = S*.11;
  for (let i=0;i<pts.length;i++){
    const a = W(pts[i]), col = colorAt(a);
    B.add(ball, a, QI, [S*.2, S*.2, S*.2], col);
    for (let j=i+1;j<pts.length;j++){
      const d = Math.hypot(pts[i][0]-pts[j][0], pts[i][1]-pts[j][1], pts[i][2]-pts[j][2]);
      if (Math.abs(d-bond) < 1e-3) rod(B, cyl, a, W(pts[j]), r, colorAt(a.clone().add(W(pts[j])).multiplyScalar(.5)).clone().offsetHSL(0, -.1, .12));
    }
  }
  return [B.cut(), gemMat];
}

// The classic 3x3x3 cube: black cubies with the six sticker colours (every cell holds exactly one cubie)
export function generateRubik(){
  const B = meshBuilder(), box = boxTpl(), s = 2*CR/3, body = s*.94, st = s*.8, th = s*.03;
  const black = new THREE.Color(.05,.05,.06);
  const cols = [[1,.82,0],[.95,.95,.95],[.8,.08,.1],[1,.45,.05],[0,.35,.8],[.05,.6,.25]].map(c => new THREE.Color(...c));   // +x +-x ... see below
  const faces = [[1,0,0,2],[-1,0,0,3],[0,1,0,1],[0,-1,0,0],[0,0,1,4],[0,0,-1,5]];   // normal, colour index
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) for (let k=0;k<3;k++){
    const c = new THREE.Vector3(-CR+(i+.5)*s, -CR+(j+.5)*s, -CR+(k+.5)*s), g = [i, j, k];
    B.add(box, c, QI, [body, body, body], black);
    for (const [nx, ny, nz, ci] of faces){
      const n = [nx, ny, nz], ax = n.findIndex(v => v !== 0), sg = n[ax];
      if ((sg > 0 ? 2 : 0) !== g[ax]) continue;                                  // only on the outer faces of the big cube
      const p = c.clone(); p.setComponent(ax, p.getComponent(ax) + sg*(body/2 + th/2));
      const sz = [st, st, st]; sz[ax] = th;
      B.add(box, p, QI, sz, cols[ci]);
    }
  }
  return [B.cut(), legoMat];
}
