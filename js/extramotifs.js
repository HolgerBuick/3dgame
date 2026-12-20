// More motifs: DNA, voxel terrain, castle. Built for the SOLVED cube, cut into 27 cells by B.cut().
import * as THREE from 'three';
import { CR } from './consts.js';
import { makePattern, meshBuilder, boxTpl, cylTpl, sphereTpl, octaTpl, tplFrom, rnd, QI, vivid, legoMat, beadMat, gemMat, plantMat } from './motifs.js';
import { rod } from './mathmotifs.js';

const Y = new THREE.Vector3(0,1,0), WHITE = new THREE.Color(1,1,1);
const hsl = (h, s, l) => new THREE.Color().setHSL(((h%1)+1)%1, s, l);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cell = (n, i, j, k, jit) => { const s = 2*CR/n; return V3(-CR+(i+.5)*s+rnd(-jit,jit)*s, -CR+(j+.5)*s+rnd(-jit,jit)*s, -CR+(k+.5)*s+rnd(-jit,jit)*s); };
let _hemi; const hemiTpl = () => _hemi ||= tplFrom(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI*2, 0, Math.PI/2));
let _tor; const torusTpl = () => _tor ||= tplFrom(new THREE.TorusGeometry(1, .42, 10, 22));

// DNA: nine double helices side by side, the four base pairs in four colours
export function generateDNA(){
  const B = meshBuilder(), cyl = cylTpl(5, false), ball = sphereTpl(6, 4);
  const A = new THREE.Color(.95,.3,.3), T = new THREE.Color(.95,.8,.2), G = new THREE.Color(.25,.55,.95), Cc = new THREE.Color(.3,.8,.45), s1 = new THREE.Color(.82,.84,.92), s2 = new THREE.Color(.72,.74,.86);
  const pairs = [[A,T],[T,A],[G,Cc],[Cc,G]], per = 2*CR/3, R = per*.28, turns = 2.2, N = 30;
  for (let i=0;i<3;i++) for (let k=0;k<3;k++){
    const cx = -CR + (i+.5)*per, cz = -CR + (k+.5)*per, ph = rnd(0, 6.28);
    let p1 = null, p2 = null;
    for (let s=0;s<=N;s++){
      const f = s/N, y = -CR*.97 + f*2*CR*.97, a = ph + f*turns*Math.PI*2;
      const a1 = V3(cx + Math.cos(a)*R, y, cz + Math.sin(a)*R), a2 = V3(cx - Math.cos(a)*R, y, cz - Math.sin(a)*R);
      B.add(ball, a1, QI, [.065,.065,.065], s1); B.add(ball, a2, QI, [.065,.065,.065], s2);
      if (p1){ rod(B, cyl, p1, a1, .04, s1); rod(B, cyl, p2, a2, .04, s2); }
      if (s % 2 === 0 && s < N){ const bp = pairs[Math.random()*4|0], mid = a1.clone().add(a2).multiplyScalar(.5);
        rod(B, cyl, a1.clone().lerp(mid, .02), mid, .035, bp[0]); rod(B, cyl, mid, a2.clone().lerp(mid, .02), .035, bp[1]); }
      p1 = a1; p2 = a2;
    }
  }
  return [B.cut(), beadMat];
}

// Voxel terrain: hills of grass, earth and stone with a few trees
export function generateVoxel(){
  const B = meshBuilder(), box = boxTpl(), N = 12, u = 2*CR/N;
  const ph = [rnd(0,6), rnd(0,6), rnd(0,6), rnd(0,6)];
  const hgt = (x, z) => Math.max(3, Math.min(N, Math.round(7 + 3.2*Math.sin(x*.45+ph[0])*Math.cos(z*.4+ph[1]) + 1.8*Math.sin((x+z)*.7+ph[2]) + 1.2*Math.cos(x*1.1-z*.8+ph[3]))));
  const H = []; for (let x=0;x<N;x++){ H.push([]); for (let z=0;z<N;z++) H[x].push(hgt(x, z)); }
  const shade = () => rnd(.86, 1.08), grass = new THREE.Color(.3,.65,.22), dirt = new THREE.Color(.45,.3,.18), stone = new THREE.Color(.5,.5,.54), sand = new THREE.Color(.85,.78,.5);
  for (let x=0;x<N;x++) for (let z=0;z<N;z++){
    const h = H[x][z];
    for (let y=0;y<h;y++){
      const nb = [[1,0],[-1,0],[0,1],[0,-1]].some(([a,b]) => (H[x+a] && H[x+a][z+b] !== undefined ? H[x+a][z+b] : 0) <= y);
      if (y < h-1 && !nb && y > 0 && y < h-3) continue;                     // hidden inside: skipped
      const top = y === h-1, col = (top ? (h <= 4 ? sand : grass) : y >= h-3 ? dirt : stone).clone().multiplyScalar(shade());
      B.add(box, V3(-CR+(x+.5)*u, -CR+(y+.5)*u, -CR+(z+.5)*u), QI, [u*.995, u*.995, u*.995], col);
    }
    if (h > 5 && h < N-3 && Math.random() < .07){                            // a tree
      const base = -CR + h*u; const trunk = new THREE.Color(.4,.26,.14), leaf = new THREE.Color(.16,.5,.18);
      for (let t=0;t<3;t++) B.add(box, V3(-CR+(x+.5)*u, base+(t+.5)*u, -CR+(z+.5)*u), QI, [u*.5, u, u*.5], trunk);
      for (const [a,b,c] of [[0,3,0],[1,2,0],[-1,2,0],[0,2,1],[0,2,-1],[0,2,0]]) B.add(box, V3(-CR+(x+.5+a)*u, base+(b+.5)*u, -CR+(z+.5+c)*u), QI, [u,u,u], leaf.clone().multiplyScalar(shade()));
    }
  }
  for (let i=0;i<3;i++) for (let k=0;k<3;k++){                              // little cloud above every column
    const c = cell(3, i, 2, k, .15); c.y = CR - u*rnd(.7,1.4);
    for (const [a,b] of [[0,0],[1,0],[0,1],[-1,0]]) B.add(box, c.clone().add(V3(a*u*.9, 0, b*u*.9)), QI, [u*.9, u*.5, u*.9], new THREE.Color(.97,.97,1));
  }
  return [B.cut(), legoMat];
}

// Castle: a keep, four round towers with red cone roofs, crenellated walls, a gate and flags
export function generateCastle(){
  const colorAt = makePattern(), B = meshBuilder(), box = boxTpl(), cyl = cylTpl(14, false), cone = cylTpl(14, false);
  const floor = -CR, t = .05, stone = c => new THREE.Color(.72,.7,.66).lerp(colorAt(c), .22), roof = new THREE.Color(.75,.2,.18), flag = hsl(Math.random(), .8, .5);
  B.add(box, V3(0, floor+t/2, 0), QI, [2*CR, t, 2*CR], new THREE.Color(.28,.55,.25).lerp(colorAt(V3(0,0,0)), .15));
  const W = CR*.78, wallH = 1.0, th = .22;
  for (const sg of [-1,1]){
    for (const [cx, cz, sx, sz] of [[0, sg*W, 2*W, th], [sg*W, 0, th, 2*W]]){
      const c = V3(cx, floor+t+wallH/2, cz); B.add(box, c, QI, [sx, wallH, sz], stone(c));
      const n = 9; for (let m=0;m<n;m++){ const f = (m/(n-1)-.5)*(sx > sz ? 2*W*.92 : 2*W*.92); if (m%2) continue;
        B.add(box, V3(cx + (sx > sz ? f : 0), floor+t+wallH+.08, cz + (sx > sz ? 0 : f)), QI, [sx > sz ? .16 : th*1.05, .16, sx > sz ? th*1.05 : .16], stone(c)); }
    }
  }
  B.add(box, V3(0, floor+t+.35, W), QI, [.5, .7, th*1.1], new THREE.Color(.3,.2,.12));
  for (const sx of [-1,1]) for (const sz of [-1,1]){
    const c = V3(sx*W, floor+t+1.1, sz*W), r = .3, h = 2.2;
    B.add(cyl, c, QI, [r, h, r], stone(c));
    B.add(cyl, c.clone().add(V3(0, h/2+.06, 0)), QI, [r*1.2, .12, r*1.2], stone(c).multiplyScalar(.85));
    B.add(cone, c.clone().add(V3(0, h/2+.12+.45, 0)), QI, [r*1.25, .9, r*1.25], roof, [1, 0]);
    B.add(box, c.clone().add(V3(r*.31, h/2+1.0, 0)), QI, [.2, .1, .01], flag); B.add(cyl, c.clone().add(V3(0, h/2+1.0, 0)), QI, [.012, .5, .012], new THREE.Color(.3,.3,.3));
  }
  const kc = V3(0, floor+t+1.2, 0); B.add(box, kc, QI, [1.1, 2.4, 1.1], stone(kc));
  for (let m=0;m<4;m++){ const a = m*Math.PI/2; for (const o of [-.3,.3]) B.add(box, V3(Math.cos(a)*.5 + Math.sin(a)*o, floor+t+2.48, Math.sin(a)*.5 - Math.cos(a)*o), QI, [.2,.16,.2], stone(kc)); }
  B.add(cone, V3(0, floor+t+2.4+.7, 0), QI, [.7, 1.4, .7], roof.clone().offsetHSL(.02,0,-.04), [1, 0]);
  B.add(octaTpl(), V3(0, floor+t+1.2, 0), QI, [.25,.25,.25], new THREE.Color(.95,.3,.9));   // treasure in the keep
  for (const [x, z] of [[.56,.2],[.56,-.2],[-.56,.2],[-.56,-.2]]) B.add(box, V3(x, floor+t+1.6, z), QI, [.02,.28,.14], new THREE.Color(1,.9,.5));
  return [B.cut(), legoMat];
}

