// More motifs: voxel terrain. Built for the SOLVED cube, cut into 27 cells by B.cut().
import * as THREE from 'three';
import { CR } from './consts.js';
import { makePattern, meshBuilder, boxTpl, cylTpl, sphereTpl, rnd, QI, vivid, legoMat } from './motifs.js';
import { rod } from './mathmotifs.js';

const Y = new THREE.Vector3(0,1,0), WHITE = new THREE.Color(1,1,1);
const hsl = (h, s, l) => new THREE.Color().setHSL(((h%1)+1)%1, s, l);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cell = (n, i, j, k, jit) => { const s = 2*CR/n; return V3(-CR+(i+.5)*s+rnd(-jit,jit)*s, -CR+(j+.5)*s+rnd(-jit,jit)*s, -CR+(k+.5)*s+rnd(-jit,jit)*s); };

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
