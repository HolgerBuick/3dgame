// Mathematical motifs: fractals, space-filling curves, knots and pipes. Built for the SOLVED cube, cut into 27 cells by B.cut().
import * as THREE from '../vendor/three.module.min.js';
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
  // a snake that fills the whole cube: head at one end, body of changing thickness, thin tail at the other, with its own skin pattern
  const n = pts.length, h0 = Math.random(), f1 = rnd(3,6), f2 = rnd(9,15), p1 = rnd(0,6), hue = rnd(.25,.8), band = 5+(Math.random()*8|0), skin = i => { const c = rainbow(h0 + i/n*hue), k = i%band; return k === 0 ? c.offsetHSL(.45,0,.12) : k === 1 || k === band-1 ? c.offsetHSL(0,0,-.2) : c; };
  const rad = i => { const t = i/(n-1); return u*Math.max(.09, (.27 + .075*Math.sin(t*6.28*f1+p1) + .035*Math.sin(t*6.28*f2)) * Math.min(1, (1-t)*9+.25) * (t < .02 ? 1.1 : 1)); };
  pts.forEach((p, i) => { const r = rad(i), col = skin(i); B.add(ball, p, QI, [r*1.03, r*1.03, r*1.03], col); if (i){ const a = pts[i-1], d = p.clone().sub(a), L = d.length(), ra = rad(i-1), m = Math.max(ra, r); B.add(cyl, a.clone().add(p).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize()), [m, L, m], col, [ra/m, r/m]); } });
  { const p = pts[0], d = p.clone().sub(pts[1]).normalize(), up = Math.abs(d.y) > .5 ? new THREE.Vector3(Math.sign(p.x)||1,0,0) : new THREE.Vector3(0,1,0), s = d.clone().cross(up), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, up, s)), at = (x,y,z) => p.clone().addScaledVector(d,x*u).addScaledVector(up,y*u).addScaledVector(s,z*u), big = sphereTpl(20,14);
    B.add(big, at(.08,.03,0), q, [u*.46,u*.33,u*.42], skin(3)); for (const k of [-1,1]){ B.add(big, at(.2,.24,k*.24), q, [u*.12,u*.12,u*.12], new THREE.Color(1,.9,.3)); B.add(big, at(.27,.27,k*.29), q, [u*.065,u*.09,u*.065], new THREE.Color(.03,.03,.04)); rod(B, cyl, at(.6,-.02,k*.01), at(.78,.02,k*.1), u*.025, new THREE.Color(.9,.1,.15)); } rod(B, cyl, at(.4,-.05,0), at(.62,-.02,0), u*.03, new THREE.Color(.9,.1,.15)); }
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
