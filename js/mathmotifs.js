// Mathematical motifs: fractals, space-filling curves, knots and pipes. Built for the SOLVED cube, cut into 27 cells by B.cut().
import * as THREE from 'three';
import { CR } from './consts.js';
import { makePattern, meshBuilder, boxTpl, cylTpl, sphereTpl, rnd, QI, legoMat, beadMat, gemMat } from './motifs.js';

const Y = new THREE.Vector3(0,1,0);
// a tube segment from a to b (round joints are added by the caller)
function rod(B, cyl, a, b, r, col){
  const d = b.clone().sub(a), len = d.length();
  B.add(cyl, a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), [r, len, r], col);
}
const rainbow = t => new THREE.Color().setHSL(((t*.85)%1+1)%1, .78, .52);

// Menger sponge (level 3): from every cube take out the middle cross, again and again
export function generateMenger(){
  const colorAt = makePattern(), B = meshBuilder(), box = boxTpl(), L = 3, N = Math.pow(3, L), u = 2*CR/N;
  const keep = (x, y, z) => { for (let l=0;l<L;l++){ const a = x%3 === 1, b = y%3 === 1, c = z%3 === 1; if ((a?1:0)+(b?1:0)+(c?1:0) >= 2) return false; x = Math.floor(x/3); y = Math.floor(y/3); z = Math.floor(z/3); } return true; };
  const c = new THREE.Vector3();
  for (let x=0;x<N;x++) for (let y=0;y<N;y++) for (let z=0;z<N;z++){
    if (!keep(x, y, z)) continue;
    c.set(-CR+(x+.5)*u, -CR+(y+.5)*u, -CR+(z+.5)*u);
    B.add(box, c.clone(), QI, [u*.985, u*.985, u*.985], colorAt(c));
  }
  return [B.cut(), gemMat];
}

// Sierpinski tetrahedron: a tetrahedron made of four half-size ones, again and again
export function generateSierpinski(){
  const colorAt = makePattern(), B = meshBuilder(), tet = tplFromTetra(), LV = 4;
  const D = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(a => new THREE.Vector3(...a).normalize());
  const build = (c, s, l) => {      // a tetrahedron of radius s: its four half-size copies sit half way towards the corners
    if (l === 0){ B.add(tet, c, QI, [s, s, s], colorAt(c)); return; }
    for (const d of D) build(c.clone().addScaledVector(d, s/2), s/2, l-1);
  };
  build(new THREE.Vector3(), CR*Math.sqrt(3)*.99, LV);
  return [B.cut(), legoMat];
}
function tplFromTetra(){
  const g = new THREE.TetrahedronGeometry(1, 0);
  return {pos:g.attributes.position.array, nor:g.attributes.normal.array, idx:Uint32Array.from({length:g.attributes.position.count}, (_,i)=>i), n:g.attributes.position.count};
}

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
