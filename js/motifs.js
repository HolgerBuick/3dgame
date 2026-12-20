// Motif generators: every level a new picture is synthesised at runtime (nothing is stored).
// Everything here is built for the SOLVED cube and cut into 27 cells by cutMesh().
import * as THREE from 'three';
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
let lastRaw = null;
export const getLastRaw = () => lastRaw;                 // the uncut mesh of the latest motif (for slicing: shift it through the cube, cut again)
export function cutMesh(P, N, C, F, TG){ lastRaw = {P, N, C, F, TG}; return cutMeshCore(P, N, C, F, TG); }
// Shift the whole picture through the cube along the three axes (fractions of the cube width, wrapping around) and cut it again.
export function recut(raw, sx, sy, sz){
  let gmax = 1; if (raw.TG) for (let t=0;t<raw.TG.length;t++) if (raw.TG[t] >= gmax) gmax = raw.TG[t] + 1;
  const per = 2*CR, ntri = raw.F.length/3, sh = [sx*per, sy*per, sz*per];
  const range = [0,1,2].map(a => sh[a] === 0 ? [0] : [-1,0,1]), lim = CR + 1e-3;
  const P = [], N = [], C = [], TG = raw.TG ? [] : undefined, F = [];
  let vi = 0, k = 0;
  for (const ix of range[0]) for (const iy of range[1]) for (const iz of range[2]){
    const o = [sh[0]+ix*per, sh[1]+iy*per, sh[2]+iz*per]; k++;
    for (let t=0;t<ntri;t++){                         // only triangles that end up inside the cube: every part is in exactly one wrap copy
      const f = [raw.F[t*3], raw.F[t*3+1], raw.F[t*3+2]];
      let skip = false;
      for (let a=0;a<3 && !skip;a++){
        const v0 = raw.P[f[0]*3+a]+o[a], v1 = raw.P[f[1]*3+a]+o[a], v2 = raw.P[f[2]*3+a]+o[a];
        if (Math.min(v0,v1,v2) > lim || Math.max(v0,v1,v2) < -lim) skip = true;
      }
      if (skip) continue;
      for (const i of f){ P.push(raw.P[i*3]+o[0], raw.P[i*3+1]+o[1], raw.P[i*3+2]+o[2]); N.push(raw.N[i*3], raw.N[i*3+1], raw.N[i*3+2]); C.push(raw.C[i*3], raw.C[i*3+1], raw.C[i*3+2]); F.push(vi++); }
      if (TG) TG.push(raw.TG[t] + (k-1)*gmax);        // every copy keeps its own lids
    }
  }
  return cutMeshCore(new Float32Array(P), new Float32Array(N), new Float32Array(C), Uint32Array.from(F), TG && Uint32Array.from(TG));
}
function cutMeshCore(P, N, C, F, TG){
  const nf = F.length/3, h = CP/2, out = Array.from({length:27}, ()=>[]);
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
  const fullyIn = (mn, mxv, ci) => { const cc=(ci-1)*CP; return mn>=cc-h && mxv<=cc+h; };
  const vert = i => [P[i*3],P[i*3+1],P[i*3+2],N[i*3],N[i*3+1],N[i*3+2],C[i*3],C[i*3+1],C[i*3+2]];
  for (let t=0;t<nf;t++){
    const i0=F[t*3], i1=F[t*3+1], i2=F[t*3+2];
    if (i0===i1 || i1===i2 || i0===i2) continue;
    const vs = [vert(i0), vert(i1), vert(i2)];
    const mn = [0,1,2].map(k=>Math.min(vs[0][k],vs[1][k],vs[2][k])), mx = [0,1,2].map(k=>Math.max(vs[0][k],vs[1][k],vs[2][k]));
    const rx = cellRange(mn[0],mx[0]), ry = cellRange(mn[1],mx[1]), rz = cellRange(mn[2],mx[2]);
    if (rx.length===1 && ry.length===1 && rz.length===1 && fullyIn(mn[0],mx[0],rx[0]) && fullyIn(mn[1],mx[1],ry[0]) && fullyIn(mn[2],mx[2],rz[0])){
      const o = out[rx[0]*9+ry[0]*3+rz[0]], cen = [(rx[0]-1)*CP,(ry[0]-1)*CP,(rz[0]-1)*CP];
      for (const p of vs) o.push(p[0]-cen[0],p[1]-cen[1],p[2]-cen[2],p[3],p[4],p[5],p[6],p[7],p[8],0);
      continue;
    }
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
        o.push(p[0]-cen[0],p[1]-cen[1],p[2]-cen[2],p[3],p[4],p[5],p[6],p[7],p[8],0);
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
      for (const v of [m, p, q]){ const pos = v.slice(0,3); pos[ax] = sg*(h - inset); o.push(pos[0],pos[1],pos[2], nrm[0],nrm[1],nrm[2], v[3],v[4],v[5], 1); }
    }
  }
  return out.map(arr => {
    if (arr.length < 30) return null;
    const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(arr), 10);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib,3,0));
    g.setAttribute('normal',   new THREE.InterleavedBufferAttribute(ib,3,3));
    g.setAttribute('color',    new THREE.InterleavedBufferAttribute(ib,3,6));
    g.setAttribute('aCut',     new THREE.InterleavedBufferAttribute(ib,1,9));      // 1 = lid of a cut
    return g;
  });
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
export const sphereTpl = (w,h) => tplCache['s'+w+'x'+h] ||= tplFrom(new THREE.SphereGeometry(1,w,h));
export const octaTpl = () => tplCache.octa ||= tplFrom(new THREE.OctahedronGeometry(1,0));
export const icoTpl  = () => tplCache.ico  ||= tplFrom(new THREE.IcosahedronGeometry(1,0));
export const boxTpl  = () => tplCache.box  ||= tplFrom(new THREE.BoxGeometry(1,1,1));
export const cylTpl  = (seg, open) => tplCache['c'+seg+open] ||= tplFrom(new THREE.CylinderGeometry(1,1,1,seg,1,open));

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
        P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(col.r, col.g, col.b);
      }
      for (let t=0;t<T.idx.length;t++) F.push(T.idx[t] + base);
      gid++; for (let t=0;t<T.idx.length/3;t++) G.push(gid);
    },
    cut(){ return cutMesh(new Float32Array(P), new Float32Array(N), new Float32Array(C), Uint32Array.from(F), Uint32Array.from(G)); }
  };
}
export const rnd = (a,b) => a + Math.random()*(b-a);
export const QI = new THREE.Quaternion();
export const vivid = c => { const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h, Math.min(1, h.s + 0.35), Math.min(.58, Math.max(.36, h.l))); };

// Lego: layers of bricks (1x1 .. 2x4 studs) packed at random, staggered like a real build
export function generateLego(){
  const colorAt = makePattern(), B = meshBuilder(), box = boxTpl(), cyl = cylTpl(12, false);
  const NS = 8, u = 2*CR/NS, H = u*1.2, studH = u*0.18, g = u*0.03;
  const L = Math.floor((2*CR - studH)/H), y0 = -CR + (2*CR - studH - L*H)/2;
  const sizes = [[2,4],[2,3],[2,2],[1,4],[1,3],[1,2],[1,1]];
  for (let l=0;l<L;l++){
    const used = Array.from({length:NS}, () => new Array(NS).fill(false));
    const cells = []; for (let i=0;i<NS;i++) for (let j=0;j<NS;j++) cells.push([i,j]);
    cells.sort(() => Math.random()-.5);
    for (const [i,j] of cells){
      if (used[i][j]) continue;
      const opts = sizes.slice(0, 6).sort(() => Math.random()-.5).concat([[1,1]]);
      for (const [a,b] of opts){
        const [w,d] = Math.random() < .5 ? [a,b] : [b,a];
        if (i+w > NS || j+d > NS) continue;
        let free = true; for (let x=i;x<i+w && free;x++) for (let z=j;z<j+d;z++) if (used[x][z]){ free = false; break; }
        if (!free) continue;
        for (let x=i;x<i+w;x++) for (let z=j;z<j+d;z++) used[x][z] = true;
        const cen = new THREE.Vector3(-CR + (i+w/2)*u, y0 + l*H + H/2, -CR + (j+d/2)*u);
        const col = vivid(colorAt(cen));
        // a real brick: top plate + four thick walls, hollow underneath with tubes (so a cut shows the wall thickness)
        const W = w*u-g, D = d*u-g, Hh = H-g, tw = u*0.2, tp = u*0.22, yb = cen.y - Hh/2, yt = cen.y + Hh/2, hw = Hh - tp;
        B.add(box, new THREE.Vector3(cen.x, yt - tp/2, cen.z), QI, [W, tp, D], col);
        for (const sd of [-1,1]){
          B.add(box, new THREE.Vector3(cen.x, yb + hw/2, cen.z + sd*(D/2 - tw/2)), QI, [W, hw, tw], col);
          B.add(box, new THREE.Vector3(cen.x + sd*(W/2 - tw/2), yb + hw/2, cen.z), QI, [tw, hw, D - 2*tw], col);
        }
        if (w >= 2 && d >= 2) for (let x=1;x<w;x++) for (let z=1;z<d;z++)
          B.add(cyl, new THREE.Vector3(-CR + (i+x)*u, yb + hw/2, -CR + (j+z)*u), QI, [u*0.3, hw, u*0.3], col);
        for (let x=0;x<w;x++) for (let z=0;z<d;z++)
          B.add(cyl, new THREE.Vector3(-CR + (i+x+.5)*u, cen.y + H/2 - g/2 + studH/2, -CR + (j+z+.5)*u), QI, [u*0.3, studH, u*0.3], col);
        break;
      }
    }
  }
  return [B.cut(), legoMat];
}

// Roots: light, winding, branching roots lying half sunk in a surface. They run across the soil tiles (and, with sgn = -1,
// along the underside of the plate) so the bottom pieces can be matched by following the roots.
// y = height of the surface, sgn = +1 roots on top of it, -1 hanging below it.
function makeRoot(B, side){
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
const ROOT_BAND = 0.07;      // free strip under the soil plate where the underside roots hang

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
  pebbles:  {NG:8, jit:.35, r:[1.1,1.5], axv:.4, bump:.07, rot:true,  tpl:()=>sphereTpl(14,10), mat:pebbleMat},
  beads:    {NG:7, jit:.12, r:[.9,1.0], axv:0,  bump:0,   rot:false, tpl:()=>sphereTpl(20,14), mat:beadMat},
  crystals: {NG:10, jit:.5, r:[1.0,1.5], axv:.15,bump:0,   rot:true,  elong:true, tpl:()=>Math.random()<.7?octaTpl():icoTpl(), mat:gemMat},
  bigcrystals: {NG:5, jit:.5, r:[1.0,1.5], axv:.15,bump:0, rot:true,  elong:true, tpl:()=>Math.random()<.7?octaTpl():icoTpl(), mat:gemMat},   // twice as big
};
export function generateBlobs(kind){
  const cfg = BLOB_CFG[kind], NG = cfg.NG, LIM = CR, sp = 2*LIM/NG, total = NG*NG*NG;
  const maxN = Math.max(sphereTpl(20,14).n, octaTpl().n, icoTpl().n), maxI = Math.max(sphereTpl(20,14).idx.length, octaTpl().idx.length, icoTpl().idx.length);
  const P = new Float32Array(total*maxN*3), N = new Float32Array(total*maxN*3), C = new Float32Array(total*maxN*3), F = new Uint32Array(total*maxI), G = new Uint32Array(total*maxI/3);
  const colorAt = makePattern(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), cen = new THREE.Vector3(), q = new THREE.Quaternion(), eul = new THREE.Euler();
  const rnd = (a,b) => a + Math.random()*(b-a);
  let vo = 0, fo = 0;
  for (let i=0;i<NG;i++) for (let j=0;j<NG;j++) for (let k=0;k<NG;k++){
    const T = cfg.tpl(), J = () => (Math.random()-.5)*sp*cfg.jit;
    cen.set(-LIM+(i+.5)*sp+J(), -LIM+(j+.5)*sp+J(), -LIM+(k+.5)*sp+J());
    const r = sp*0.5*rnd(cfg.r[0], cfg.r[1]);
    const S = [r*rnd(1-cfg.axv,1+cfg.axv), r*rnd(1-cfg.axv,1+cfg.axv), r*rnd(1-cfg.axv,1+cfg.axv)];
    if (cfg.elong){ const e = Math.random()*3|0; for (let a=0;a<3;a++) S[a] *= a===e ? rnd(1.6,2.3) : 0.72; }
    if (cfg.rot) q.setFromEuler(eul.set(Math.random()*6.28, Math.random()*6.28, Math.random()*6.28)); else q.identity();
    const ph = [Math.random()*6.28, Math.random()*6.28, Math.random()*6.28];
    const c = colorAt(cen).clone(); c.offsetHSL((Math.random()-.5)*0.03, 0, (Math.random()-.5)*(kind==='beads'?0.04:0.14));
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
    G.fill(i*NG*NG + j*NG + k + 1, fo/3, (fo + T.idx.length)/3);
    vo += T.n; fo += T.idx.length;
  }
  return [cutMesh(P.subarray(0,vo*3), N.subarray(0,vo*3), C.subarray(0,vo*3), F.subarray(0,fo), G.subarray(0,fo/3)), cfg.mat];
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
  const R = CR*0.99, c = (r,g,b) => new THREE.Color(r,g,b);
  add(new THREE.SphereGeometry(1, 96, 64), (u, col) => { u.multiplyScalar(R * (1 + col.userData)); }, u => {
    const e = fbm(u.x*1.7+seed, u.y*1.7, u.z*1.7), polar = Math.abs(u.y);
    let col, h = 0;
    if (e < .40) col = c(.04,.14,.45).lerp(c(.08,.32,.68), e/.40);
    else if (e < .50) col = c(.10,.42,.78);
    else { h = (e-.50)*0.22;
      col = e < .53 ? c(.86,.78,.5) : e < .66 ? c(.2,.58,.2).lerp(c(.1,.4,.15), (e-.53)/.13) : e < .76 ? c(.5,.38,.25) : c(.95,.95,.97); }
    if (polar > .86){ col = col.lerp(c(.96,.97,1), Math.min(1,(polar-.86)/.06)); h = Math.max(h, 0.01); }
    col.userData = h; return col;
  });
  add(new THREE.SphereGeometry(1, 32, 22), u => u.multiplyScalar(0.85), u => c(1, .35+.3*fbm(u.x*3,u.y*3,u.z*3), .08));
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



// ---------- Forest: pines and broad-leaved trees on a meadow, with mushrooms and flowers ----------
export function generateForest(){
  const colorAt = makePattern(), B = meshBuilder();
  const cyl = cylTpl(8, false), cone = cylTpl(9, false), ball = sphereTpl(8, 6), box = boxTpl();
  const soilH = 0.2, floor = -CR + ROOT_BAND + soilH, side = CR - 0.1, root = makeRoot(B, side);
  const ST = 6, st = 2*CR/ST;
  for (let i=0;i<ST;i++) for (let j=0;j<ST;j++){
    const c = new THREE.Vector3(-CR+(i+.5)*st, -CR+ROOT_BAND+soilH/2, -CR+(j+.5)*st);
    B.add(box, c, QI, [st, soilH, st], new THREE.Color(.2,.45,.12).lerp(colorAt(c), .15).multiplyScalar(rnd(.85,1.05)));
  }
  const green = pos => new THREE.Color().setHSL(rnd(.24,.37), rnd(.5,.72), rnd(.27,.4)).lerp(colorAt(pos), .16);
  const NT = 3, sp = 2*CR/NT;
  for (let i=0;i<NT;i++) for (let j=0;j<NT;j++){
    const x = Math.max(-side+.3, Math.min(side-.3, -CR+(i+.5)*sp + rnd(-.22,.22))), z = Math.max(-side+.3, Math.min(side-.3, -CR+(j+.5)*sp + rnd(-.22,.22)));
    const H = rnd(2.4, 2.85), pine = Math.random() < .5, trunkH = H*(pine ? .3 : .42), r = rnd(.07,.1);
    const bark = new THREE.Color(.35,.22,.12).lerp(colorAt(new THREE.Vector3(x,0,z)), .12).multiplyScalar(rnd(.85,1.1));
    B.add(cyl, new THREE.Vector3(x, floor+trunkH/2, z), QI, [r, trunkH, r], bark, [1.3, .8]);
    const rootCol = new THREE.Color(.8,.64,.42).lerp(colorAt(new THREE.Vector3(x,0,z)), .2), nR = 5 + (Math.random()*3|0), a0 = Math.random()*6.28, a1 = Math.random()*6.28;
    for (let k=0;k<nR;k++) root(new THREE.Vector3(x, floor, z), a0 + k/nR*6.28 + rnd(-.3,.3), rnd(.7,1.1), rnd(.035,.05), 2, rootCol, floor, 1);                 // on the meadow
    for (let k=0;k<nR;k++) root(new THREE.Vector3(x, -CR+ROOT_BAND, z), a1 + k/nR*6.28 + rnd(-.3,.3), rnd(.7,1.1), rnd(.035,.05), 2, rootCol, -CR+ROOT_BAND, -1);   // under the plate
    if (pine){
      const L = 4 + (Math.random()*2|0), base = floor + trunkH*.55, span = H - trunkH*.55, R0 = rnd(.5,.66);
      for (let l=0;l<L;l++){
        const t = l/L, h = span/L*1.8, y = base + t*span*.8 + h/2, Rl = R0*(1 - t*.72);
        B.add(cone, new THREE.Vector3(x, Math.min(CR-.02-h/2, y), z), QI, [Rl, h, Rl], green(new THREE.Vector3(x,y,z)).multiplyScalar(.85), [1, 0]);
      }
    } else {
      const cy = floor + trunkH + (H-trunkH)*.45, rc = (H-trunkH)*.5, nb = 5 + (Math.random()*3|0);
      for (let k=0;k<nb;k++){
        const rb = rc*rnd(.5,.8), o = new THREE.Vector3(rnd(-1,1), rnd(-.5,.8), rnd(-1,1)).multiplyScalar(rc*.55);
        const p = new THREE.Vector3(x+o.x, Math.min(CR-.03-rb, cy+o.y), z+o.z);
        p.x = Math.max(-side+rb*.3, Math.min(side-rb*.3, p.x)); p.z = Math.max(-side+rb*.3, Math.min(side-rb*.3, p.z));
        B.add(ball, p, QI, [rb, rb*.9, rb], green(p));
      }
    }
  }
  // mushrooms and flowers between the trees
  for (let k=0;k<16;k++){
    const x = rnd(-side, side), z = rnd(-side, side), p = new THREE.Vector3(x, floor, z);
    if (Math.random() < .5){
      const hh = rnd(.1,.17), rr = rnd(.07,.1);
      B.add(cyl, new THREE.Vector3(x, floor+hh/2, z), QI, [rr*.5, hh, rr*.5], new THREE.Color(.95,.92,.82));
      B.add(ball, new THREE.Vector3(x, floor+hh, z), QI, [rr*1.5, rr*.9, rr*1.5], new THREE.Color().setHSL(Math.random()<.5 ? .0 : .08, .8, .45));
    } else {
      B.add(cyl, new THREE.Vector3(x, floor+.07, z), QI, [.012, .14, .012], new THREE.Color(.2,.5,.15));
      B.add(ball, new THREE.Vector3(x, floor+.15, z), QI, [.055, .055, .055], new THREE.Color().setHSL(Math.random(), .85, .6));
    }
  }
  return [B.cut(), plantMat];
}

// ---------- Fish: a swirling school of little fish ----------
export function generateFish(){
  const colorAt = makePattern(), B = meshBuilder();
  const body = sphereTpl(12, 8), fin = octaTpl(), eye = sphereTpl(6, 4);
  const NG = 5, sp = 2*CR/NG, Y = new THREE.Vector3(0,1,0), Z = new THREE.Vector3(0,0,1);
  const q = new THREE.Quaternion(), qp = new THREE.Quaternion(), off = new THREE.Vector3(), p = new THREE.Vector3();
  const WHITE = new THREE.Color(1,1,1), BLACK = new THREE.Color(.04,.04,.06);
  const at = (c, o) => off.set(o[0], o[1], o[2]).applyQuaternion(q).add(c).clone();
  for (let i=0;i<NG;i++) for (let j=0;j<NG;j++) for (let k=0;k<NG;k++){
    const c = new THREE.Vector3(-CR+(i+.5)*sp, -CR+(j+.5)*sp, -CR+(k+.5)*sp).add(new THREE.Vector3(rnd(-.3,.3), rnd(-.3,.3), rnd(-.3,.3)).multiplyScalar(sp));
    c.x = Math.max(-CR+.3, Math.min(CR-.3, c.x)); c.y = Math.max(-CR+.2, Math.min(CR-.2, c.y)); c.z = Math.max(-CR+.3, Math.min(CR-.3, c.z));
    // swim around the vertical axis (a slow whirl), a little pitch and noise
    const phi = Math.atan2(c.x, c.z) - Math.PI/2 + rnd(-.45,.45);
    q.setFromAxisAngle(Y, phi); qp.setFromAxisAngle(Z, rnd(-.3,.3)); q.multiply(qp);
    const L = sp*rnd(.4,.5), main = vivid(colorAt(c)), belly = main.clone().lerp(WHITE, .5);
    const fc = main.clone().offsetHSL(rnd(-.08,.08), 0, -.1);
    B.add(body, c, q, [L, L*.42, L*.24], main);
    B.add(body, at(c, [L*.05, -L*.13, 0]), q, [L*.85, L*.26, L*.2], belly);
    B.add(fin, at(c, [-L*1.05, 0, 0]), q, [L*.4, L*.46, L*.03], fc);
    B.add(fin, at(c, [L*.05, L*.42, 0]), q, [L*.42, L*.3, L*.03], fc);
    for (const s of [1,-1]){
      B.add(eye, at(c, [L*.62, L*.12, s*L*.17]), q, [L*.1, L*.1, L*.1], WHITE);
      B.add(eye, at(c, [L*.69, L*.12, s*L*.2]), q, [L*.055, L*.055, L*.055], BLACK);
    }
  }
  return [B.cut(), beadMat];
}

// ---------- Town: roads, houses with gable roofs, towers with lit windows, cars ----------
export function generateTown(){
  const colorAt = makePattern(), B = meshBuilder();
  const box = boxTpl(), prism = cylTpl(3, false), cone = cylTpl(10, false), cyl = cylTpl(8, false), ball = sphereTpl(8, 6);
  const baseH = 0.1, floor = -CR + baseH, NL = 3, road = 0.22, lot = (2*CR - road*(NL+1))/NL;
  const ST = 6, st = 2*CR/ST;
  for (let i=0;i<ST;i++) for (let j=0;j<ST;j++){                               // asphalt, tinted a little by the pattern
    const c = new THREE.Vector3(-CR+(i+.5)*st, -CR+baseH/2, -CR+(j+.5)*st);
    B.add(box, c, QI, [st, baseH, st], new THREE.Color(.2,.21,.24).lerp(colorAt(c), .15));
  }
  const qa = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), -Math.PI/2), qb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2);
  const qx = qb.clone().multiply(qa);
  const grey = new THREE.Color(.74,.74,.78), lit = new THREE.Color(1,.9,.5), dark = new THREE.Color(.2,.27,.38);
  const types = [2,2,1,1,2,1,0,1,0].sort(() => Math.random()-.5);       // 3 towers, 4 blocks, 2 houses
  for (let i=0;i<NL;i++) for (let j=0;j<NL;j++){
    const cx = -CR + road + lot/2 + i*(lot+road), cz = -CR + road + lot/2 + j*(lot+road);
    const w = lot*rnd(.72,.95), d = lot*rnd(.72,.95), c0 = new THREE.Vector3(cx, 0, cz);
    B.add(box, new THREE.Vector3(cx, floor+.02, cz), QI, [lot, .04, lot], new THREE.Color(.62,.64,.6).lerp(colorAt(c0), .2));   // pavement
    const type = types[i*NL+j];                           // 0 house, 1 block, 2 tower
    const H = type === 0 ? rnd(.6,.95) : type === 1 ? rnd(1.6,2.4) : rnd(2.6,3.05), top = floor + .04 + H;
    const wall = colorAt(new THREE.Vector3(cx, floor+H/2, cz)).clone().lerp(grey, .4), cy = floor + .04 + H/2;
    B.add(box, new THREE.Vector3(cx, cy, cz), QI, [w, H, d], wall);
    if (type > 0){                                        // windows on the four sides
      const rows = Math.floor(H/.2), colsX = Math.max(1, Math.floor(w/.2)), colsZ = Math.max(1, Math.floor(d/.2));
      for (let r=0;r<rows;r++){
        const y = floor + .04 + .14 + r*.2; if (y > top - .1) break;
        for (let a=0;a<colsX;a++) for (const sd of [1,-1])
          B.add(box, new THREE.Vector3(cx - w/2 + (a+.5)*w/colsX, y, cz + sd*d/2), QI, [.09, .09, .02], Math.random()<.55 ? lit : dark);
        for (let a=0;a<colsZ;a++) for (const sd of [1,-1])
          B.add(box, new THREE.Vector3(cx + sd*w/2, y, cz - d/2 + (a+.5)*d/colsZ), QI, [.02, .09, .09], Math.random()<.55 ? lit : dark);
      }
    } else {                                              // house: door, windows, gable roof
      B.add(box, new THREE.Vector3(cx, floor+.04+.1, cz + d/2), QI, [.1, .2, .02], new THREE.Color(.4,.24,.14));
      for (const sx of [-1,1]) B.add(box, new THREE.Vector3(cx + sx*w*.28, floor+.04+H*.6, cz + d/2), QI, [.1, .1, .02], lit);
    }
    const roofCol = new THREE.Color(.62,.24,.18).lerp(colorAt(c0), .2).multiplyScalar(rnd(.85,1.1));
    if (type === 0){
      const Hr = rnd(.28,.4), alongZ = Math.random() < .5;
      if (alongZ) B.add(prism, new THREE.Vector3(cx, top + Hr/3, cz), qa, [w*1.08/1.732, d+.06, Hr/1.5], roofCol);
      else        B.add(prism, new THREE.Vector3(cx, top + Hr/3, cz), qx, [d*1.08/1.732, w+.06, Hr/1.5], roofCol);
    } else if (type === 1){
      B.add(box, new THREE.Vector3(cx, top+.04, cz), QI, [w+.04, .08, d+.04], new THREE.Color(.35,.35,.4));
      B.add(box, new THREE.Vector3(cx + w*.15, top+.14, cz - d*.1), QI, [w*.3, .12, d*.3], new THREE.Color(.5,.5,.55));
    } else {
      B.add(box, new THREE.Vector3(cx, top+.04, cz), QI, [w+.04, .08, d+.04], new THREE.Color(.3,.3,.36));
      const sh = Math.min(.4, CR-.02-top-.08);
      if (sh > .1) B.add(cone, new THREE.Vector3(cx, top+.08+sh/2, cz), QI, [w*.14, sh, w*.14], new THREE.Color(.8,.2,.2), [1, 0]);
    }
  }
  for (let k=0;k<14;k++){                                  // cars on the roads
    const onX = Math.random() < .5, lane = Math.floor(Math.random()*(NL+1)), t = rnd(-CR+.2, CR-.2);
    const rc = -CR + road/2 + lane*(lot+road), x = onX ? t : rc + rnd(-.05,.05), z = onX ? rc + rnd(-.05,.05) : t;
    B.add(box, new THREE.Vector3(x, floor+.05, z), QI, onX ? [.17,.06,.09] : [.09,.06,.17], new THREE.Color().setHSL(Math.random(), .8, .5));
    B.add(box, new THREE.Vector3(x, floor+.1, z), QI, onX ? [.08,.05,.08] : [.08,.05,.08], new THREE.Color(.7,.85,.95));
  }
  return [B.cut(), legoMat];
}
