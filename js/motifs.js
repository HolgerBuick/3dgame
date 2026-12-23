// Motif generators: every level a new picture is synthesised at runtime (nothing is stored).
// Everything here is built for the SOLVED cube and cut into 27 cells by cutMesh().
import * as THREE from '../vendor/three.module.min.js';
import { CP, CR } from './consts.js';

// The lid of a cut (aCut = 1) looks like a ground section: matte, a little paler, fine diagonal hatching and grain.
function cutLook(m){
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCut;\nvarying float vCut;\nvarying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = aCut; vLoc = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCut;\nvarying vec3 vLoc;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vCut > 0.5){
          float gr = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 base = mix(diffuseColor.rgb, vec3(gr), 0.4) * 0.88 + 0.07;
          float stripe = step(0.55, fract((vLoc.x + vLoc.y + vLoc.z) * 30.0));
          float grain = fract(sin(dot(floor(vLoc * 220.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          diffuseColor.rgb = base * mix(0.74, 1.0, stripe) * (0.9 + 0.2*grain);
        }`)
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nif (vCut > 0.5) specularStrength = 0.0;');
  };
  return m;
}
export const brainMat  = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0x555555, shininess:35, side:THREE.DoubleSide}));
export const pebbleMat = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0xaaaaaa, shininess:90, side:THREE.DoubleSide}));
export const beadMat   = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0xffffff, shininess:140, side:THREE.DoubleSide}));
export const gemMat    = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0xffffff, shininess:200, side:THREE.DoubleSide}));
export const planetMat = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0x335577, shininess:25, side:THREE.DoubleSide}));
export const legoMat   = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0x666666, shininess:70, side:THREE.DoubleSide}));
export const plantMat  = cutLook(new THREE.MeshPhongMaterial({vertexColors:true, specular:0x222222, shininess:20, side:THREE.DoubleSide}));

// Cut a triangle mesh (positions P, normals N, colors C, indices F) into the 27 cell boxes.
// TG (optional): group id per triangle (one group = one convex primitive). With it, every cut gets a lid, so cut
// solids (Lego bricks, tree trunks ...) look solid instead of hollow.
export const cutProgress = {report:null};              // called with 0 .. 1 while a mesh is being cut
// The triangles of one cell, 20 bytes per point: position (3 floats), normal + lid flag (4 bytes), colour (4 bytes)
class Cell {
  constructor(){ this.n = 0; this.size(1024); }
  size(m){ const grow = (T, old, k) => { const a = new T(m*k); if (old) a.set(old); return a; }; this.pos = grow(Float32Array, this.pos, 3); this.nor = grow(Int8Array, this.nor, 4); this.col = grow(Uint8Array, this.col, 4); this.max = m; }
  add(x, y, z, a, b, c, r, g, bl, cut){
    if (this.n === this.max) this.size(this.max*2);
    const i = this.n*3, j = this.n*4, P = this.pos, N = this.nor, C = this.col; this.n++;
    P[i] = x; P[i+1] = y; P[i+2] = z; N[j] = Math.round(a*127); N[j+1] = Math.round(b*127); N[j+2] = Math.round(c*127); N[j+3] = cut;
    C[j] = r >= 1 ? 255 : r*255+.5; C[j+1] = g >= 1 ? 255 : g*255+.5; C[j+2] = bl >= 1 ? 255 : bl*255+.5; C[j+3] = 255;
  }
}
function cellGeometry(pos, nor, col){
  const g = new THREE.BufferGeometry(), n = new THREE.InterleavedBuffer(nor, 4), c = new THREE.InterleavedBuffer(col, 4);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(n, 3, 0, true));
  g.setAttribute('aCut',   new THREE.InterleavedBufferAttribute(n, 1, 3));      // 1 = lid of a cut
  g.setAttribute('color',  new THREE.InterleavedBufferAttribute(c, 3, 0, true));
  return g;
}
// plain arrays for the way from the background thread to the page, and back to geometries
export const packCells = geoms => geoms.map(g => g && [g.attributes.position.array, g.attributes.normal.data.array, g.attributes.color.data.array]);
export const unpackCells = cells => cells.map(c => c && cellGeometry(...c));

// Ambient shadow: corners, gaps and everything below or between other things get darker. The surfaces are entered into a coarse
// grid of little boxes; from every point some rays look outwards, and the more they meet the darker the point becomes.
const AO_DIRS = Array.from({length:22}, (_, i) => { const y = 1-(i+.5)/11, r = Math.sqrt(1-y*y), a = i*2.39996; return [Math.cos(a)*r, y, Math.sin(a)*r]; });
function ambientShadow(P, N, C, F, strength){
  const G = 72, g = 2*CR/G, occ = new Float32Array(G*G*G), nv = P.length/3, ix = v => Math.floor((v+CR)/g);
  const mark = (x, y, z) => { const a = ix(x), b = ix(y), c = ix(z); if (a >= 0 && b >= 0 && c >= 0 && a < G && b < G && c < G) occ[(a*G+b)*G+c] = 1; };
  for (let t=0;t<F.length;t+=3){
    const a = F[t]*3, b = F[t+1]*3, c = F[t+2]*3, L = Math.max(Math.abs(P[a]-P[b]),Math.abs(P[a+1]-P[b+1]),Math.abs(P[a+2]-P[b+2]),Math.abs(P[a]-P[c]),Math.abs(P[a+1]-P[c+1]),Math.abs(P[a+2]-P[c+2]),Math.abs(P[c]-P[b]),Math.abs(P[c+1]-P[b+1]),Math.abs(P[c+2]-P[b+2])), n = Math.min(90, Math.ceil(L/g*1.2));
    if (n <= 1){ mark((P[a]+P[b]+P[c])/3, (P[a+1]+P[b+1]+P[c+1])/3, (P[a+2]+P[b+2]+P[c+2])/3); continue; }
    for (let i=0;i<=n;i++) for (let k=0;k<=n-i;k++){ const u = i/n, v = k/n, w = 1-u-v; mark(P[a]*w+P[b]*u+P[c]*v, P[a+1]*w+P[b+1]*u+P[c+1]*v, P[a+2]*w+P[b+2]*u+P[c+2]*v); }
  }
  const at = (x, y, z) => { const a = ix(x), b = ix(y), c = ix(z); return a >= 0 && b >= 0 && c >= 0 && a < G && b < G && c < G ? occ[(a*G+b)*G+c] : 0; };
  const steps = [1.9, 3.1, 4.6, 6.6, 9.2], fade = [1, .9, .75, .5, .28], seen = new Map();      // in grid boxes
  for (let i=0;i<nv;i++){
    const x = P[i*3], y = P[i*3+1], z = P[i*3+2], nx = N[i*3], ny = N[i*3+1], nz = N[i*3+2]; if (Math.abs(x) > CR+.1 || Math.abs(y) > CR+.1 || Math.abs(z) > CR+.1) continue;
    const key = ((ix(x*1.0001)+8)*96+ix(y)+8)*96+ix(z)+8 + ((Math.round(nx*2)+2)*25+(Math.round(ny*2)+2)*5+Math.round(nz*2)+2)*1048576; let k = seen.get(key);      // neighbours that look the same way share the answer
    if (k === undefined){
      let sum = 0, all = 0; const ox = x+nx*g*.9, oy = y+ny*g*.9, oz = z+nz*g*.9;
      for (const [dx,dy,dz] of AO_DIRS){ const d = dx*nx+dy*ny+dz*nz; if (d < .2) continue; const w = d*(1+.35*dy); all += w; for (let s=0;s<5;s++){ const r = steps[s]*g; if (at(ox+dx*r, oy+dy*r, oz+dz*r)){ sum += w*fade[s]; break; } } }
      k = all ? 1-strength*Math.pow(sum/all, 1.15) : 1; seen.set(key, k);
    }
    C[i*3] *= k; C[i*3+1] *= Math.pow(k, 1.04); C[i*3+2] *= Math.pow(k, .97);
  }
}
export function cutMesh(P, N, C, F, TG, shadow = .62){
  if (TG) ambientShadow(P, N, C, F, shadow);
  const nf = F.length/3, h = CP/2, out = Array.from({length:27}, () => new Cell());
  const caps = TG ? new Map() : null;
  const clip = (poly, axis, sign, limit) => {            // keep points with sign*(p[axis]-limit) <= 0
    const res = [];
    for (let i=0;i<poly.length;i++){
      const p = poly[i], q = poly[(i+1)%poly.length];
      const dp = sign*(p[axis]-limit), dq = sign*(q[axis]-limit);
      if (dp <= 0) res.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)){
        const t = dp/(dp-dq); res.push(p.map((x,k)=>x+(q[k]-x)*t));
      }
    }
    return res;
  };
  const cellRange = (mn, mxv) => { const r=[]; for (let ci=0;ci<3;ci++){ const cc=(ci-1)*CP; if (mxv>=cc-h && mn<=cc+h) r.push(ci); } return r; };
  const vert = i => [P[i*3],P[i*3+1],P[i*3+2],N[i*3],N[i*3+1],N[i*3+2],C[i*3],C[i*3+1],C[i*3+2]];
  // the one cell (0..2) an axis range lies strictly inside, or -1
  const only = (a, b, c) => { const mn = a < b ? (a < c ? a : c) : (b < c ? b : c), mx = a > b ? (a > c ? a : c) : (b > c ? b : c), i = Math.floor((mn + 3*h)/CP), cc = (i-1)*CP; return i >= 0 && i < 3 && mn > cc-h && mx < cc+h ? i : -1; };
  for (let t=0;t<nf;t++){
    if ((t & 4095) === 0 && cutProgress.report) cutProgress.report(t/nf);
    const i0=F[t*3], i1=F[t*3+1], i2=F[t*3+2];
    if (i0===i1 || i1===i2 || i0===i2) continue;
    const a0 = i0*3, a1 = i1*3, a2 = i2*3, ox = only(P[a0],P[a1],P[a2]);
    if (ox >= 0){ const oy = only(P[a0+1],P[a1+1],P[a2+1]); if (oy >= 0){ const oz = only(P[a0+2],P[a1+2],P[a2+2]); if (oz >= 0){      // the usual case: nothing to cut
      const o = out[ox*9+oy*3+oz], x = (ox-1)*CP, y = (oy-1)*CP, z = (oz-1)*CP;
      o.add(P[a0]-x,P[a0+1]-y,P[a0+2]-z, N[a0],N[a0+1],N[a0+2], C[a0],C[a0+1],C[a0+2], 0); o.add(P[a1]-x,P[a1+1]-y,P[a1+2]-z, N[a1],N[a1+1],N[a1+2], C[a1],C[a1+1],C[a1+2], 0); o.add(P[a2]-x,P[a2+1]-y,P[a2+2]-z, N[a2],N[a2+1],N[a2+2], C[a2],C[a2+1],C[a2+2], 0);
      continue; } } }
    const vs = [vert(i0), vert(i1), vert(i2)];
    const mn = [0,1,2].map(k=>Math.min(vs[0][k],vs[1][k],vs[2][k])), mx = [0,1,2].map(k=>Math.max(vs[0][k],vs[1][k],vs[2][k]));
    const rx = cellRange(mn[0],mx[0]), ry = cellRange(mn[1],mx[1]), rz = cellRange(mn[2],mx[2]);
    for (const cx of rx) for (const cy of ry) for (const cz of rz){
      const cen = [(cx-1)*CP,(cy-1)*CP,(cz-1)*CP];
      let poly = vs;
      for (let ax=0; ax<3 && poly.length>=3; ax++){ poly = clip(poly, ax, 1, cen[ax]+h); if (poly.length>=3) poly = clip(poly, ax, -1, cen[ax]-h); }
      if (poly.length < 3) continue;
      if (caps){
        const g = TG[t];
        for (const p of poly) for (let ax=0; ax<3; ax++) for (const sg of [1,-1]){
          if (Math.abs(p[ax] - (cen[ax] + sg*h)) < 1e-4){
            const key = (g*27 + cx*9+cy*3+cz)*6 + ax*2 + (sg>0 ? 0 : 1);
            let arr = caps.get(key); if (!arr) caps.set(key, arr = []);
            arr.push([p[0]-cen[0], p[1]-cen[1], p[2]-cen[2], p[6], p[7], p[8]]);
          }
        }
      }
      const o = out[cx*9+cy*3+cz];
      for (let k=1;k<poly.length-1;k++) for (const p of [poly[0],poly[k],poly[k+1]])
        o.add(p[0]-cen[0],p[1]-cen[1],p[2]-cen[2],p[3],p[4],p[5],p[6],p[7],p[8],0);
    }
  }
  if (caps) for (const [key, pts] of caps){            // lids: convex hull of the points on the cell wall
    const plane = key % 6, ax = plane >> 1, sg = plane % 2 === 0 ? 1 : -1, cell = Math.floor(key/6) % 27, grp = Math.floor(key/162);
    const inset = 0.0005 + 0.0005*(7 - grp % 8);          // lids of different bodies never share one plane (later body in front)
    const a = (ax+1)%3, b = (ax+2)%3, uniq = [];
    for (const p of pts) if (!uniq.some(q => Math.abs(q[a]-p[a]) < 1e-4 && Math.abs(q[b]-p[b]) < 1e-4)) uniq.push(p);
    const ci = [Math.floor(cell/9), Math.floor(cell/3)%3, cell%3][ax];
    if ((ci === 0 && sg < 0) || (ci === 2 && sg > 0)) continue;       // outer wall of the whole cube: nothing is cut there
    if (uniq.length < 3) continue;
    uniq.sort((p,q) => p[a]-q[a] || p[b]-q[b]);
    const cr = (o,p,q) => (p[a]-o[a])*(q[b]-o[b]) - (p[b]-o[b])*(q[a]-o[a]);
    const lo = [], up = [];
    for (const p of uniq){ while (lo.length>=2 && cr(lo[lo.length-2], lo[lo.length-1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i=uniq.length-1;i>=0;i--){ const p = uniq[i]; while (up.length>=2 && cr(up[up.length-2], up[up.length-1], p) <= 0) up.pop(); up.push(p); }
    const hull = lo.slice(0,-1).concat(up.slice(0,-1));
    if (hull.length < 3) continue;
    let area = 0; for (let i=0;i<hull.length;i++){ const p = hull[i], q = hull[(i+1)%hull.length]; area += p[a]*q[b] - q[a]*p[b]; }
    if (Math.abs(area) < 2e-5) continue;
    const m = [0,0,0,0,0,0]; for (const p of hull) for (let k=0;k<6;k++) m[k] += p[k]/hull.length;
    m[ax] = sg*(h - inset);
    const nrm = [0,0,0]; nrm[ax] = sg;
    const o = out[cell];
    for (let i=0;i<hull.length;i++){
      const p = hull[i], q = hull[(i+1)%hull.length];
      for (const v of [m, p, q]){ const pos = v.slice(0,3); pos[ax] = sg*(h - inset); o.add(pos[0],pos[1],pos[2], nrm[0],nrm[1],nrm[2], v[3],v[4],v[5], 1); }
    }
  }
  return out.map(o => o.n < 3 ? null : cellGeometry(o.pos.slice(0, o.n*3), o.nor.slice(0, o.n*4), o.col.slice(0, o.n*4)));
}


/* ----- synthesized pebbles: nothing is stored, a new picture is generated every level ----- */
export function basePattern(){
  const kind = ['rainbow','blobs','shells','stripes'][Math.random()*4|0], h0 = Math.random(), R = CR;
  const col = (h, sat, l) => new THREE.Color().setHSL(((h%1)+1)%1, sat, l);
  if (kind === 'rainbow'){
    const d = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5).normalize();
    const norm = R*(Math.abs(d.x)+Math.abs(d.y)+Math.abs(d.z));
    return p => col(h0 + (p.dot(d)/norm*.5+.5)*0.85, .75, .52);
  }
  if (kind === 'blobs'){
    const n = 4 + (Math.random()*2|0);
    const seeds = Array.from({length:n}, (_,i) => ({p:new THREE.Vector3((Math.random()*2-1)*1.3,(Math.random()*2-1)*1.3,(Math.random()*2-1)*1.3), c:col(h0 + i/n + Math.random()*.05, .8, .5)}));
    return p => { const m = new THREE.Color(0,0,0); let wsum = 0;
      for (const sd of seeds){ const w = 1/Math.pow(p.distanceToSquared(sd.p)+0.15, 2); m.r+=sd.c.r*w; m.g+=sd.c.g*w; m.b+=sd.c.b*w; wsum+=w; }
      return m.multiplyScalar(1/wsum); };
  }
  const bands = 5, pal = Array.from({length:bands}, (_,i) => col(h0 + i*0.19, .75, .5 + (i%2)*.08));
  if (kind === 'shells'){ const c0 = new THREE.Vector3((Math.random()*2-1)*1.1,(Math.random()*2-1)*1.1,(Math.random()*2-1)*1.1);
    return p => pal[Math.min(bands-1, Math.floor(p.distanceTo(c0)/(R*2.4)*bands))]; }
  const ax = Math.random()*3|0;
  return p => pal[Math.min(bands-1, Math.max(0, Math.floor((p.getComponent(ax)+R)/(2*R)*bands)))];
}
// Make every one of the 27 pieces look different: on top of the pattern, lightness changes along one random
// direction, saturation along a second and hue along a third (all perpendicular), so no two cells share the same colours.
export function makePattern(){
  const base = basePattern(), R = CR;
  const u = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5).normalize();
  const v = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5).cross(u).normalize();
  const w = new THREE.Vector3().crossVectors(u, v);           // third direction: hue shift
  const hsl = {};
  return p => {
    const c = base(p).clone().getHSL(hsl);
    const lu = p.dot(u)/R, sv = p.dot(v)/R, hw = p.dot(w)/R;  // each about -1 .. 1
    return new THREE.Color().setHSL(((hsl.h + hw*0.08)%1+1)%1, Math.min(1, Math.max(.25, hsl.s + sv*0.3)), Math.min(.8, Math.max(.22, hsl.l + lu*0.22)));
  };
}

const tplCache = {};
export function tplFrom(g){
  g = g.index ? g : g;                                    // polyhedra are non-indexed, spheres are indexed
  const n = g.attributes.position.count;
  const idx = g.index ? g.index.array : Uint32Array.from({length:n}, (_,i)=>i);
  return {pos:g.attributes.position.array, nor:g.attributes.normal.array, idx, n};
}
// Template shapes are made once and kept. three.js draws random numbers for the ids of new geometries; without this guard the first picture
// after a start would use up a different part of the seeded random sequence, and a saved puzzle would come back as another picture.
const cached = (key, make) => { if (!tplCache[key]){ const r = Math.random; Math.random = () => .5; try { tplCache[key] = tplFrom(make()); } finally { Math.random = r; } } return tplCache[key]; };
export const sphereTpl = (w,h) => cached('s'+w+'x'+h, () => new THREE.SphereGeometry(1,w,h));
export const octaTpl = () => cached('octa', () => new THREE.OctahedronGeometry(1,0));
export const icoTpl  = () => cached('ico', () => new THREE.IcosahedronGeometry(1,0));
export const boxTpl  = () => cached('box', () => new THREE.BoxGeometry(1,1,1));
export const cylTpl  = (seg, open) => cached('c'+seg+open, () => new THREE.CylinderGeometry(1,1,1,seg,1,open));

// Collects transformed template shapes into one mesh, then cuts it into the 27 cells.
// taper [r0,r1] narrows a cylinder from bottom (r0) to top (r1).
export function meshBuilder(){
  const P = [], N = [], C = [], F = [], G = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  let gid = 0;
  return {
    add(T, pos, q, s, col, taper){
      const base = P.length/3;
      for (let i=0;i<T.n;i++){
        const ux = T.pos[i*3], uy = T.pos[i*3+1], uz = T.pos[i*3+2];
        const f = taper ? taper[0] + (taper[1]-taper[0])*(uy+0.5) : 1;
        v.set(ux*s[0]*f, uy*s[1], uz*s[2]*f).applyQuaternion(q).add(pos);
        n.set(T.nor[i*3]/s[0], T.nor[i*3+1]/s[1], T.nor[i*3+2]/s[2]).applyQuaternion(q).normalize();
        const cc = typeof col === 'function' ? col(ux, uy, uz) : col;
        P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(cc.r, cc.g, cc.b);
      }
      for (let t=0;t<T.idx.length;t++) F.push(T.idx[t] + base);
      gid++; for (let t=0;t<T.idx.length/3;t++) G.push(gid);
    },
    // centres of the cells that hold (almost) nothing, so a generator can put something there: an empty cube cannot be placed by looking at it
    empty(min = 24){
      const cnt = new Array(27).fill(0), ix = v => Math.min(2, Math.floor((v+CR)/CP));
      for (let i=0;i<P.length;i+=3) if (Math.max(Math.abs(P[i]), Math.abs(P[i+1]), Math.abs(P[i+2])) < CR) cnt[ix(P[i])*9 + ix(P[i+1])*3 + ix(P[i+2])]++;
      return cnt.flatMap((n, c) => n < min ? [new THREE.Vector3((Math.floor(c/9)-1)*CP, (Math.floor(c/3)%3-1)*CP, (c%3-1)*CP)] : []);
    },
    cut(shadow){ return cutMesh(new Float32Array(P), new Float32Array(N), new Float32Array(C), Uint32Array.from(F), Uint32Array.from(G), shadow); }
  };
}
export const rnd = (a,b) => a + Math.random()*(b-a);
export const QI = new THREE.Quaternion();
export const vivid = c => { const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h, Math.min(1, h.s + 0.35), Math.min(.58, Math.max(.36, h.l))); };

// Roots: light, winding, branching roots lying half sunk in a surface. They run across the soil tiles (and, with sgn = -1,
// along the underside of the plate) so the bottom pieces can be matched by following the roots.
// y = height of the surface, sgn = +1 roots on top of it, -1 hanging below it.
export function makeRoot(B, side){
  const rootCyl = cylTpl(6, true), rootJoint = sphereTpl(6, 4), UP = new THREE.Vector3(0,1,0), q = new THREE.Quaternion();
  return function root(p, ang, len, r, depth, col, y, sgn){
    let pos = p.clone(), a = ang, left = len;
    while (left > 0 && r > 0.006){
      const stepL = Math.min(0.13, left);
      a += rnd(-.45, .45);
      const nxt = pos.clone().add(new THREE.Vector3(Math.cos(a)*stepL, 0, Math.sin(a)*stepL));
      if (Math.abs(nxt.x) > side || Math.abs(nxt.z) > side) break;
      const r2 = r*0.9;
      nxt.y = y - sgn*r2*0.35;                                            // half sunk into the surface
      const d = nxt.clone().sub(pos);
      q.setFromUnitVectors(UP, d.clone().normalize());
      B.add(rootCyl, pos.clone().add(nxt).multiplyScalar(.5), q, [1, d.length(), 1], col, [r, r2]);
      B.add(rootJoint, nxt, QI, [r2, r2, r2], col);
      if (depth > 0 && Math.random() < .3) root(nxt, a + (Math.random()<.5?-1:1)*rnd(.6,1.2), left*rnd(.35,.6), r2*0.7, depth-1, col, y, sgn);
      pos = nxt; r = r2; left -= stepL;
    }
  };
}
export const ROOT_BAND = 0.07;      // free strip under the soil plate where the underside roots hang

// Plants: a bed of soil with branching plants, leaves and flowers growing up to the top
export function generatePlants(){
  const colorAt = makePattern(), B = meshBuilder();
  const cyl = cylTpl(7, true), joint = sphereTpl(8, 6), small = sphereTpl(6, 4), box = boxTpl();
  const UP = new THREE.Vector3(0,1,0), X = new THREE.Vector3(1,0,0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const soilH = 0.24, floor = -CR + ROOT_BAND + soilH, top = CR - 0.07, side = CR - 0.05;
  // soil: tiles, slightly tinted by the pattern so every bottom piece looks a bit different
  const ST = 6, st = 2*CR/ST;
  for (let i=0;i<ST;i++) for (let j=0;j<ST;j++){
    const c = new THREE.Vector3(-CR+(i+.5)*st, -CR+ROOT_BAND+soilH/2, -CR+(j+.5)*st);
    B.add(box, c, QI, [st, soilH, st], new THREE.Color(.24,.16,.10).lerp(colorAt(c), .12).multiplyScalar(rnd(.9,1.05)));
  }
  const perp = d => { const v = new THREE.Vector3(rnd(-1,1), rnd(-1,1), rnd(-1,1)); return v.sub(d.clone().multiplyScalar(v.dot(d))).normalize(); };
  const clampP = p => { p.x = Math.max(-side, Math.min(side, p.x)); p.z = Math.max(-side, Math.min(side, p.z)); p.y = Math.max(floor, Math.min(top, p.y)); return p; };
  function grow(p, dir, len, r, depth, stemCol, leafCol){
    const end = clampP(p.clone().addScaledVector(dir, len));
    const d = end.clone().sub(p), l = d.length();
    if (l > 0.01){
      q.setFromUnitVectors(UP, d.clone().normalize());
      B.add(cyl, p.clone().add(end).multiplyScalar(.5), q, [1, l, 1], stemCol, [r, r*0.75]);
      B.add(joint, end, QI, [r*.75, r*.75, r*.75], stemCol);
    }
    const dirN = l > 0.01 ? d.normalize() : dir;
    if (depth < 4) for (let k=0;k<2;k++){                                   // leaves
      const at = p.clone().lerp(end, rnd(.35,.9)), out = perp(dirN);
      q.setFromUnitVectors(X, out); q2.setFromAxisAngle(out, rnd(0, Math.PI)); q.premultiply(q2);
      B.add(small, at.addScaledVector(out, 0.09), q, [0.11, 0.018, 0.05], leafCol.clone().multiplyScalar(rnd(.8,1.15)));
    }
    if (depth === 0){                                                        // flower
      const fc = vivid(colorAt(end)), e1 = perp(dirN), e2 = new THREE.Vector3().crossVectors(dirN, e1);
      B.add(small, end, QI, [0.04, 0.04, 0.04], new THREE.Color(1, .85, .2));
      for (let k=0;k<5;k++){
        const a = k/5*Math.PI*2, rad = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
        q.setFromUnitVectors(X, rad);
        B.add(small, end.clone().addScaledVector(rad, 0.055), q, [0.05, 0.012, 0.03], fc);
      }
      return;
    }
    const kids = Math.random() < .35 ? 3 : 2;
    for (let k=0;k<kids;k++){
      const nd = dirN.clone().applyAxisAngle(perp(dirN), rnd(.3,.75)); nd.y += 0.55; nd.normalize();
      grow(end, nd, len*rnd(.74,.86), r*0.72, depth-1, stemCol, leafCol);
    }
  }
  const root = makeRoot(B, side);
  const NP = 3, sp = 2*(CR-0.3)/(NP-1);
  for (let i=0;i<NP;i++) for (let j=0;j<NP;j++){
    const base = new THREE.Vector3(-(CR-0.3) + i*sp + rnd(-.15,.15), floor, -(CR-0.3) + j*sp + rnd(-.15,.15));
    const tint = colorAt(base.clone().setY(0));
    const stemCol = new THREE.Color(.35,.45,.18).lerp(tint, .15), leafCol = new THREE.Color(.2,.55,.18).lerp(tint, .3);
    grow(base, new THREE.Vector3(rnd(-.15,.15), 1, rnd(-.15,.15)).normalize(), rnd(.8,.95), 0.055, 4, stemCol, leafCol);
    const rootCol = new THREE.Color(.92,.82,.62).lerp(tint, .25);
    const nRoots = 5 + (Math.random()*3|0), a0 = Math.random()*6.28;
    for (let k=0;k<nRoots;k++) root(base.clone().setY(floor), a0 + k/nRoots*6.28 + rnd(-.3,.3), rnd(.7,1.15), rnd(.03,.04), 2, rootCol, floor, 1);
    const a1 = Math.random()*6.28;                                                    // and on the underside of the plate
    for (let k=0;k<nRoots;k++) root(base.clone().setY(-CR + ROOT_BAND), a1 + k/nRoots*6.28 + rnd(-.3,.3), rnd(.7,1.15), rnd(.03,.04), 2, rootCol, -CR + ROOT_BAND, -1);
  }
  return [B.cut(), plantMat];
}

// Fill the cube with a grid of jittered, randomly rotated blobs (pebbles, beads, crystals)
export const BLOB_CFG = {
  pebbles:  {NG:8, mix:true, jit:.35, r:[1.1,1.5], axv:.4, bump:.07, rot:true,  tpl:()=>sphereTpl(14,10), mat:pebbleMat},
  beads:    {NG:8, mix:true, jit:.12, r:[.9,1.0], axv:0,  bump:0,   rot:false, tpl:()=>sphereTpl(20,14), mat:beadMat},
  crystals: {NG:10, shadow:.3, mix:true, big:[.3,.46], small:[.05,.075], gap:.72, jit:.5, r:[1.0,1.5], axv:.15,bump:0,   rot:true,  elong:true, tpl:()=>Math.random()<.7?octaTpl():icoTpl(), mat:gemMat},
};
export function generateBlobs(kind){
  const MAXB = 1100, cfg = BLOB_CFG[kind], NG = cfg.NG, LIM = CR, sp = 2*LIM/NG, total = cfg.mix ? MAXB : NG*NG*NG;
  const maxN = Math.max(sphereTpl(20,14).n, octaTpl().n, icoTpl().n), maxI = Math.max(sphereTpl(20,14).idx.length, octaTpl().idx.length, icoTpl().idx.length);
  const P = new Float32Array(total*maxN*3), N = new Float32Array(total*maxN*3), C = new Float32Array(total*maxN*3), F = new Uint32Array(total*maxI), G = new Uint32Array(total*maxI/3);
  const colorAt = makePattern(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), cen = new THREE.Vector3(), q = new THREE.Quaternion(), eul = new THREE.Euler();
  const rnd = (a,b) => a + Math.random()*(b-a);
  let vo = 0, fo = 0;
  // blobs: every grid cell one blob - or (mix) a random packing of spheres of all sizes: the biggest are placed first, then ever smaller
  // ones fill the gaps (like a gravel / bead mixture), so there are a few giants, many middle-sized and swarms of tiny ones
  const blobs = [];
  if (!cfg.mix){ for (let i=0;i<NG;i++) for (let j=0;j<NG;j++) for (let k=0;k<NG;k++){ const J = () => (Math.random()-.5)*sp*cfg.jit;
    blobs.push({x:-LIM+(i+.5)*sp+J(), y:-LIM+(j+.5)*sp+J(), z:-LIM+(k+.5)*sp+J(), r:sp*0.5*rnd(cfg.r[0], cfg.r[1])}); } }
  else {
    let r = LIM*rnd(...(cfg.big || [.42,.62])); const rmin = LIM*rnd(...(cfg.small || [.055,.085])), gap = cfg.gap || (kind==='beads' ? 1.0 : 0.93), cap = MAXB;
    const fall = () => rnd(.88, .96);
    while (r > rmin && blobs.length < cap){
      let fails = 0;
      while (fails < 70 && blobs.length < cap){
        const rr = r*rnd(.85, 1.1), m = Math.min(rr*.55, LIM*.5);
        const x = rnd(-LIM+m, LIM-m), y = rnd(-LIM+m, LIM-m), z = rnd(-LIM+m, LIM-m);
        let ok = true;
        for (const o of blobs){ const dx = o.x-x, dy = o.y-y, dz = o.z-z, d = (rr+o.r)*gap; if (dx*dx+dy*dy+dz*dz < d*d){ ok = false; break; } }
        if (ok){ blobs.push({x, y, z, r:rr}); fails = 0; } else fails++;
      }
      r *= fall();
    }
  }
  let gid = 0;
  for (const bl of blobs){
    const T = cfg.mix && !cfg.elong ? sphereTpl(bl.r > LIM*.3 ? 20 : bl.r > LIM*.14 ? 14 : 9, bl.r > LIM*.3 ? 14 : bl.r > LIM*.14 ? 10 : 6) : cfg.tpl(), r = bl.r;
    cen.set(bl.x, bl.y, bl.z);
    const S = [r*rnd(1-cfg.axv,1+cfg.axv), r*rnd(1-cfg.axv,1+cfg.axv), r*rnd(1-cfg.axv,1+cfg.axv)];
    if (cfg.elong){ const e = Math.random()*3|0; for (let a=0;a<3;a++) S[a] *= a===e ? rnd(1.6,2.3) : 0.72; }
    if (cfg.rot) q.setFromEuler(eul.set(Math.random()*6.28, Math.random()*6.28, Math.random()*6.28)); else q.identity();
    const ph = [Math.random()*6.28, Math.random()*6.28, Math.random()*6.28];
    const c = colorAt(cen).clone();
    if (cfg.mix && Math.random() < .14) c.copy(colorAt(new THREE.Vector3(rnd(-LIM,LIM), rnd(-LIM,LIM), rnd(-LIM,LIM))));                       // every now and then an odd one out
    c.offsetHSL((Math.random()-.5)*(cfg.mix ? .07 : .03), 0, (Math.random()-.5)*(cfg.mix ? (kind==='beads' ? .2 : .3) : kind==='beads' ? .04 : .14));
    for (let n=0;n<T.n;n++){
      const ux = T.pos[n*3], uy = T.pos[n*3+1], uz = T.pos[n*3+2];
      const bump = cfg.bump ? 1 + cfg.bump*(Math.sin(ux*3+ph[0]) + Math.sin(uy*4+ph[1]) + 0.85*Math.sin(uz*3.5+ph[2])) : 1;
      v.set(ux*S[0]*bump, uy*S[1]*bump, uz*S[2]*bump).applyQuaternion(q).add(cen);
      v.x = Math.max(-LIM+.005, Math.min(LIM-.005, v.x)); v.y = Math.max(-LIM+.005, Math.min(LIM-.005, v.y)); v.z = Math.max(-LIM+.005, Math.min(LIM-.005, v.z));
      nrm.set(T.nor[n*3]/S[0], T.nor[n*3+1]/S[1], T.nor[n*3+2]/S[2]).applyQuaternion(q).normalize();
      const o = (vo+n)*3;
      P[o]=v.x; P[o+1]=v.y; P[o+2]=v.z; N[o]=nrm.x; N[o+1]=nrm.y; N[o+2]=nrm.z; C[o]=c.r; C[o+1]=c.g; C[o+2]=c.b;
    }
    for (let t=0;t<T.idx.length;t++) F[fo+t] = T.idx[t] + vo;
    G.fill(++gid, fo/3, (fo + T.idx.length)/3);
    vo += T.n; fo += T.idx.length;
  }
  return [cutMesh(P.subarray(0,vo*3), N.subarray(0,vo*3), C.subarray(0,vo*3), F.subarray(0,fo), G.subarray(0,fo/3), cfg.shadow), cfg.mat];
}

// Planet with continents, oceans, polar caps and a glowing core (random each time)
export function generatePlanet(){
  const seed = Math.random()*1000|0;
  const hash = (x,y,z) => { let h = Math.imul(x,374761393) + Math.imul(y,668265263) + Math.imul(z,2147483629) + seed*1013; h = Math.imul(h ^ (h>>>13), 1274126177); return ((h ^ (h>>>16))>>>0)/4294967295; };
  const sm = t => t*t*(3-2*t);
  const vnoise = (x,y,z) => { const xi=Math.floor(x), yi=Math.floor(y), zi=Math.floor(z), fx=sm(x-xi), fy=sm(y-yi), fz=sm(z-zi);
    const L = (a,b,t) => a+(b-a)*t, H = (dx,dy,dz) => hash(xi+dx,yi+dy,zi+dz);
    return L(L(L(H(0,0,0),H(1,0,0),fx),L(H(0,1,0),H(1,1,0),fx),fy), L(L(H(0,0,1),H(1,0,1),fx),L(H(0,1,1),H(1,1,1),fx),fy), fz); };
  const fbm = (x,y,z) => (vnoise(x,y,z) + .5*vnoise(x*2,y*2,z*2) + .25*vnoise(x*4,y*4,z*4) + .125*vnoise(x*8,y*8,z*8)) / 1.875;
  const parts = [];
  const add = (g, fnPos, fnCol) => {
    const a = g.attributes.position.array, n = g.attributes.position.count, P = new Float32Array(n*3), C = new Float32Array(n*3);
    for (let i=0;i<n;i++){ const u = new THREE.Vector3(a[i*3],a[i*3+1],a[i*3+2]); const col = fnCol(u); fnPos(u, col); P.set([u.x,u.y,u.z], i*3); C.set([col.r,col.g,col.b], i*3); }
    parts.push({P, C, F:g.index.array, n});
  };
  const R = CR*0.95, c = (r,g,b) => new THREE.Color(r,g,b), dir = () => new THREE.Vector3(rnd(-1,1), rnd(-.8,.8), rnd(-1,1)).normalize();
  // weather: torn bands of cloud along the latitudes and a few hurricanes with spiral arms
  const storms = Array.from({length:4}, () => { const d = dir(), e = new THREE.Vector3(0,1,0).cross(d).normalize(); return {d, e, f:d.clone().cross(e), r:rnd(.2,.5), s:d.y > 0 ? 1 : -1}; });
  const clouds = u => { const k = fbm(u.x*2+9,u.y*2,u.z*2)*1.6, m = fbm(u.x*2.6+k+31, u.y*6.5+k, u.z*2.6+k); let a = Math.max(0, Math.min(1, (m-.56)*9));
    for (const {d,e,f,r,s} of storms){ const t = u.distanceTo(d)/r; if (t > 1.15) continue; const g = Math.atan2(u.dot(f), u.dot(e))*s, arm = .5+.5*Math.cos(2*g + 11*Math.pow(t,.6) + m*2), w = t < .09 ? 0 : t < .3 ? 1 : Math.max(0, Math.min(1, (arm-.25-t*.35)*4)); a = a*Math.min(1, Math.max(0, t*4-3.2)) + w*Math.min(1, (1.15-t)*4); }
    return Math.min(1, a); };
  add(new THREE.SphereGeometry(1, 230, 150), (u, col) => { u.multiplyScalar(R * (1 + col.userData)); }, u => {
    const e = fbm(u.x*1.7+seed, u.y*1.7, u.z*1.7), polar = Math.abs(u.y);
    let col, h = 0;
    if (e < .40) col = c(.04,.14,.45).lerp(c(.08,.32,.68), e/.40);
    else if (e < .50) col = c(.10,.42,.78);
    else { h = (e-.50)*0.22;
      col = e < .53 ? c(.86,.78,.5) : e < .66 ? c(.2,.58,.2).lerp(c(.1,.4,.15), (e-.53)/.13) : e < .76 ? c(.5,.38,.25) : c(.95,.95,.97); }
    if (polar > .86){ col = col.lerp(c(.96,.97,1), Math.min(1,(polar-.86)/.06)); h = Math.max(h, 0.01); }
    const w = clouds(u); col.lerp(c(.97,.98,1), w*.93); col.userData = h + w*.018; return col;
  });
  add(new THREE.SphereGeometry(1, 32, 22), u => u.multiplyScalar(0.85), u => c(1, .35+.3*fbm(u.x*3,u.y*3,u.z*3), .08));
  // the corners: a cratered moon, a smaller one, satellites and a rocket-sized bit of space traffic
  const corners = []; for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) corners.push(new THREE.Vector3(x,y,z)); corners.sort(() => Math.random()-.5);
  const moon = (o, r, col) => { const cr = Array.from({length:14}, () => [dir(), rnd(.12,.42)]); add(new THREE.SphereGeometry(1, 40, 26), (u, cc) => u.multiplyScalar(r*cc.userData).add(o), u => { let h = 1, s = 1; for (const [d,w] of cr){ const t = u.distanceTo(d)/w; if (t < 1){ h -= .07*w*3*(1-t*t); s *= .78+.2*t; } else if (t < 1.25){ h += .015; s *= 1.08; } } const k = col.clone().multiplyScalar(s*(.9+.25*fbm(u.x*4,u.y*4,u.z*4))); k.userData = h; return k; }); };
  const part = (g, o, q, col) => add(g, u => u.applyQuaternion(q).add(o), () => col.clone());
  corners.forEach((v, i) => { const o = v.clone().multiplyScalar(CR*(i < 2 ? .8 : .84)); if (i === 0) return moon(o, CR*.19, c(.8,.79,.76)); if (i === 1) return moon(o, CR*.12, c(.78,.5,.36));
    if (i < 5){ const s = rnd(.7,1.2), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-.6,.6),rnd(0,6),rnd(-.6,.6))), at = (x,y,z) => new THREE.Vector3(x,y,z).multiplyScalar(s).applyQuaternion(q).add(o); part(new THREE.BoxGeometry(.1*s,.14*s,.1*s), o, q, c(.85,.7,.3)); for (const k of [-1,1]){ part(new THREE.BoxGeometry(.2*s,.1*s,.012*s), at(k*.17,0,0), q, c(.15,.25,.65)); part(new THREE.BoxGeometry(.05*s,.015*s,.015*s), at(k*.06,0,0), q, c(.8,.8,.85)); } part(new THREE.SphereGeometry(.05*s,12,8), at(0,.09,0), q, c(.93,.93,.96)); return; }
    for (let k=0;k<7;k++){ const r = rnd(.015,.075); part((g => { g.setIndex([...Array(g.attributes.position.count).keys()]); return g; })(new THREE.IcosahedronGeometry(r,1)), o.clone().add(new THREE.Vector3(rnd(-.17,.17),rnd(-.17,.17),rnd(-.17,.17))), QI, c(.5,.42,.36).multiplyScalar(rnd(.7,1.3))); } });
  // merge + smooth normals + cut
  let nv = 0, nfTot = 0; parts.forEach(p => { nv += p.n; nfTot += p.F.length; });
  const P = new Float32Array(nv*3), C = new Float32Array(nv*3), F = new Uint32Array(nfTot), N = new Float32Array(nv*3);
  let vo = 0, fo = 0;
  const TG = new Uint32Array(nfTot/3);
  parts.forEach((p, pi) => { P.set(p.P, vo*3); C.set(p.C, vo*3); for (let t=0;t<p.F.length;t++) F[fo+t] = p.F[t]+vo; TG.fill(pi+1, fo/3, (fo+p.F.length)/3); vo += p.n; fo += p.F.length; });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3();
  for (let t=0;t<F.length/3;t++){
    const i0=F[t*3], i1=F[t*3+1], i2=F[t*3+2];
    a.fromArray(P,i0*3); b.fromArray(P,i1*3); cc.fromArray(P,i2*3); cc.sub(a); b.sub(a); cc.crossVectors(b,cc);
    for (const i of [i0,i1,i2]){ N[i*3]+=cc.x; N[i*3+1]+=cc.y; N[i*3+2]+=cc.z; }
  }
  for (let i=0;i<nv;i++){ const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1; N[i*3]/=l; N[i*3+1]/=l; N[i*3+2]/=l; }
  return [cutMesh(P, N, C, F, TG), planetMat];
}
