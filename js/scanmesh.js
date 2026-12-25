// Turns a scanned surface (models/*.bin: counts, points, triangles) into the 27 pieces.
import * as THREE from '../vendor/three.module.min.js';
import { CP, GRID, CELL, cellCentre } from './consts.js';
import { cutMesh, meshBuilder, sphereTpl, cylTpl } from './motifs.js';

// how deep every point lies in a furrow (+1) or on a ridge (-1): compare the point with its smoothed surroundings, fine and coarse
function hollowness(P, N, F, nv){
  const out = new Float32Array(nv), cnt = new Float32Array(nv); let Q = P.slice();
  for (let t=0;t<F.length;t++) cnt[F[t]] += 2;
  for (let it=1; it<=14; it++){
    const S = new Float32Array(nv*3);
    for (let t=0;t<F.length;t+=3) for (let k=0;k<3;k++){ const i = F[t+k]*3, a = F[t+(k+1)%3]*3, b = F[t+(k+2)%3]*3; for (let c=0;c<3;c++) S[i+c] += Q[a+c] + Q[b+c]; }
    for (let i=0;i<nv;i++) if (cnt[i]) for (let c=0;c<3;c++) S[i*3+c] = Q[i*3+c]*.35 + S[i*3+c]/cnt[i]*.65; else for (let c=0;c<3;c++) S[i*3+c] = Q[i*3+c];
    Q = S;
    if (it === 3 || it === 14){ const d = new Float32Array(nv); let sum = 0; for (let i=0;i<nv;i++){ d[i] = (Q[i*3]-P[i*3])*N[i*3] + (Q[i*3+1]-P[i*3+1])*N[i*3+1] + (Q[i*3+2]-P[i*3+2])*N[i*3+2]; sum += Math.abs(d[i]); }
      const s = (it === 3 ? .22 : .42)/(sum/nv || 1); for (let i=0;i<nv;i++) out[i] += Math.max(-.6, Math.min(.6, d[i]*s)); }
  }
  let flux = 0; const e = new THREE.Vector3(), f = new THREE.Vector3();      // some scans are stored with their triangles facing inwards: then turn the result round
  for (let t=0;t<F.length;t+=3){ const a = F[t]*3, b = F[t+1]*3, c = F[t+2]*3; e.set(P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]); f.set(P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]); e.cross(f); flux += e.x*P[a] + e.y*P[a+1] + e.z*P[a+2]; }
  const sg = flux < 0 ? -1 : 1;
  for (let i=0;i<nv;i++) out[i] = Math.max(-1, Math.min(1, out[i]*sg));
  return out;
}
// cubes the figure does not reach: pearls and gold coins of very different size lie there (always the same ones)
function treasure(P){
  const G = GRID, cnt = new Array(G*G*G).fill(0), B = meshBuilder(); for (let i=0;i<P.length;i+=3){ let c = 0; for (let k=0;k<3;k++) c = c*G + Math.max(0, Math.min(G-1, Math.floor(P[i+k]/CELL + G/2))); cnt[c]++; }
  let s = 7; const R = (a, b) => { s = s*16807%2147483647; return a + (b-a)*s/2147483647; }, col = (h, sa, l) => new THREE.Color().setHSL(h, sa, l);
  cnt.forEach((n, c) => { if (n >= 60) return; const o = new THREE.Vector3(cellCentre(Math.floor(c/(G*G))), cellCentre(Math.floor(c/G)%G), cellCentre(c%G)), balls = [];
    for (let i=0;i<(n ? 7 : 15);i++) for (let t=0;t<40;t++){ const r = (n ? .1 : .2)*Math.pow(R(.25,1),1.8)+.018, p = new THREE.Vector3(R(-1,1),R(-1,1),R(-1,1)).multiplyScalar(CELL/2-r-.03), hue = R(0,1); if (balls.some(b => b.p.distanceTo(p) < b.r+r+.01)) continue; balls.push({p, r}); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R(0,6),R(0,6),0)); p.add(o);
      if (R(0,1) < .45) B.add(cylTpl(24,false), p, q, [r*1.1,r*.22,r*1.1], col(.125,.85,.55)); else B.add(sphereTpl(24,16), p, q, [r,r,r], hue < .55 ? col(.1,.35,.9) : hue < .75 ? col(.98,.75,.45) : hue < .9 ? col(.6,.75,.5) : col(.8,.55,.55)); p.sub(o); break; } });
  return B.mesh();
}
export function buildScan(buf, color, rotation, fill){
  const [nv, nf] = new Uint32Array(buf, 0, 2);
  const F = new Uint32Array(buf, 8 + nv*12, nf*3), src = new Float32Array(buf, 8, nv*3), v = new THREE.Vector3();
  // turn upright, then stretch each axis a little so the model fills the 3x3x3 grid better
  const fitted = (tx, ty, tz) => {
    const P = new Float32Array(nv*3), rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tx, ty, tz)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation))), lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9];
    for (let i=0;i<nv;i++){ v.set(src[i*3],src[i*3+1],src[i*3+2]).applyMatrix4(rot); P[i*3] = v.x; P[i*3+1] = v.y; P[i*3+2] = v.z; for (let k=0;k<3;k++){ lo[k] = Math.min(lo[k],P[i*3+k]); hi[k] = Math.max(hi[k],P[i*3+k]); } }
    const ext = [0,1,2].map(k => hi[k]-lo[k]), st = ext.map(e => Math.pow(1/e, 0.6)), fit = 3*CP*0.97/Math.max(...ext.map((e,k) => e*st[k])), cnt = new Array(27).fill(0);
    for (let i=0;i<nv;i++){ let c = 0; for (let k=0;k<3;k++){ P[i*3+k] = (P[i*3+k] - (lo[k]+hi[k])/2) * st[k] * fit; c = c*3 + Math.max(0, Math.min(2, Math.floor(P[i*3+k]/CP + 1.5))); } cnt[c]++; }
    return {P, least:Math.min(...cnt.filter((_, c) => c !== 13)), hollow:cnt[13] === 0};
  };
  let best = fitted(0,0,0);                                        // an empty cube could not be placed by looking at it: then try slightly turned
  search: for (const a of [.15,.3,.45,.6]) for (const [x,y,z] of [[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]]){ if (best.least >= 25) break search; const t = fitted(x*a,y*a,z*a); if (t.least > best.least) best = t; }
  const P = best.P;
  // smooth vertex normals
  const N = new Float32Array(nv*3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t=0;t<nf;t++){
    const i0=F[t*3], i1=F[t*3+1], i2=F[t*3+2];
    a.fromArray(P,i0*3); b.fromArray(P,i1*3); c.fromArray(P,i2*3);
    c.sub(a); b.sub(a); c.crossVectors(b,c);
    for (const i of [i0,i1,i2]){ N[i*3]+=c.x; N[i*3+1]+=c.y; N[i*3+2]+=c.z; }
  }
  for (let i=0;i<nv;i++){ const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1; N[i*3]/=l; N[i*3+1]/=l; N[i*3+2]/=l; }
  const C = new Float32Array(nv*3), hollow = hollowness(P, N, F, nv);
  for (let i=0;i<nv;i++){ const h = hollow[i], dark = Math.max(0, h), k = 1 - .62*dark + .16*Math.max(0, -h);       // furrows darker and redder, ridges lighter
    C[i*3] = Math.min(1, color[0]*(k + .12*dark)); C[i*3+1] = Math.min(1, color[1]*k*(1 - .16*dark)); C[i*3+2] = Math.min(1, color[2]*k*(1 - .14*dark)); }
  if (best.hollow && !fill && GRID === 3){                                                // nothing at all in the middle cube: a small, darker inner layer goes there
    const twice = (a, f) => { const r = new a.constructor(a.length*2); r.set(a); for (let i=0;i<a.length;i++) r[a.length+i] = f(a[i]); return r; };
    return cutMesh(twice(P, x => x*.38), twice(N, x => x), twice(C, x => x*.7), twice(F, i => i+nv));
  }
  if (fill){ const m = treasure(P), join = (a, b, f = x => x) => { const r = new a.constructor(a.length+b.length); r.set(a); for (let i=0;i<b.length;i++) r[a.length+i] = f(b[i]); return r; }; return cutMesh(join(P, m.P), join(N, m.N), join(C, m.C), join(F, m.F, i => i+nv)); }
  return cutMesh(P, N, C, F);
}
