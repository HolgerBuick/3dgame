// Real landscapes (models/*.dem, made with tools/heights.py): three places, one above the other, each one fills a floor of the cube.
import * as THREE from '../vendor/three.module.min.js';
import { CR, GRID, CELL } from './consts.js';
import { cutMesh } from './motifs.js';

const C = (r, g, b) => new THREE.Color(r, g, b), mix = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t))), step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };
const SNOW = C(.96,.975,1), ROCK = C(.46,.43,.42);
const BANDS = [C(.36,.27,.27),C(.45,.3,.26),C(.62,.45,.33),C(.72,.42,.28),C(.8,.36,.24),C(.86,.45,.28),C(.78,.33,.22),C(.9,.72,.52),C(.93,.84,.68)];
// colour of the ground: h = height 0..1, m = metres, s = slope (0 flat, 1 steep), n = a little irregularity (-1..1), flat = height of the water
const PLACES = {
  everest:   {water:false, col:(h, m, s, n) => mix(mix(C(.72,.84,.95), SNOW, h*1.6), C(.27,.29,.36), step(.4,.66,s+n*.08)*(1-.25*h)), under:C(.33,.35,.42)},
  matterhorn:{water:false, col:(h, m, s, n) => { const g = mix(mix(C(.2,.42,.17), C(.5,.58,.27), h*4+n*.2), ROCK, step(.27,.42,h+s*.12+n*.05)); return mix(g, SNOW, step(.4,.56,h+n*.05)*(1-step(.55,.85,s))); }, under:C(.42,.35,.3)},
  fuji:      {water:false, col:(h, m, s, n) => mix(mix(C(.15,.36,.2), C(.34,.47,.24), h*5+n*.3), mix(C(.42,.22,.19), SNOW, step(.6,.74,h+n*.07)), step(.27,.42,h+n*.05)), under:C(.3,.2,.19)},
  crater:    {water:true,  col:(h, m, s, n) => mix(mix(C(.18,.4,.2), C(.42,.5,.3), h*1.2+n*.3), C(.68,.62,.55), step(.3,.6,s+n*.08)), under:C(.4,.33,.3)},
  meteor:    {water:false, col:(h, m, s, n) => mix(mix(C(.93,.8,.58), C(.84,.55,.34), step(.1,.65,h)+n*.12), C(.95,.88,.76), step(.76,.97,h)+step(.5,.8,s)*.35), under:C(.7,.42,.28)},
  canyon:    {water:false, col:(h, m, s, n) => h < .035 ? C(.16,.5,.55) : h > .87 && s < .4 ? mix(C(.35,.45,.24), C(.55,.55,.33), .5+n*.5) : BANDS[Math.max(0, Math.min(8, Math.floor(h*10.5+n*.25)))].clone(), under:C(.5,.28,.22)}
};
export function buildRelief(buf, names){
  const [N, K] = new Uint32Array(buf, 0, 2), P = [], Nr = [], Col = [], F = [], G = GRID, cell = (N-1)/G, d = 2*CR/(N-1), size = 12 + N*N*2 + (N%2)*2, eps = 1.5e-3;
  for (let f=0;f<Math.min(K,G);f++){
    const at = 8+f*size, [lo, hi, level] = new Float32Array(buf, at, 3), raw = new Uint16Array(buf, at+12, N*N), place = PLACES[names[f]], y0 = CR-(f+1)*CELL+.02, top = CELL*.86, H = new Float32Array(N*N), wet = new Uint8Array(N*N);
    for (let i=0;i<N*N;i++) H[i] = raw[i]/65535; const wl = (level-lo)/(hi-lo); if (place.water) for (let j=0;j<N;j++) for (let i=0;i<N;i++){ const a = j*N+i, near = q => Math.abs(H[q]-wl)*(hi-lo) < 2.5; let k = 0; for (const [x,z] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){ const u = Math.min(N-1,Math.max(0,i+x)), w = Math.min(N-1,Math.max(0,j+z)); if (near(w*N+u)) k++; } wet[a] = k >= 4 ? 1 : 0; }
    // valleys darker, ridges lighter: height compared with its smoothed surroundings
    let S = H.slice(); for (let it=0;it<10;it++){ const Q = S.slice(); for (let j=0;j<N;j++) for (let i=0;i<N;i++) Q[j*N+i] = (S[j*N+Math.max(0,i-1)]+S[j*N+Math.min(N-1,i+1)]+S[Math.max(0,j-1)*N+i]+S[Math.min(N-1,j+1)*N+i])/4; S = Q; }
    const Y = i => y0+.09+H[i]*(top-.0), noise = (i, j) => Math.sin(i*.9+Math.sin(j*.7)*2)*.5+Math.sin(j*1.3+i*.37)*.5, grad = (i, j) => { const l = Math.max(0,i-1), r = Math.min(N-1,i+1), u = Math.max(0,j-1), v = Math.min(N-1,j+1); return [(H[j*N+r]-H[j*N+l])*top/((r-l)*d), (H[v*N+i]-H[u*N+i])*top/((v-u)*d)]; };
    const slopes = new Float32Array(N*N); let mean = 0; for (let j=0;j<N;j++) for (let i=0;i<N;i++){ const [a,b] = grad(i,j); slopes[j*N+i] = Math.hypot(a,b); mean += slopes[j*N+i]/(N*N); }
    const colour = (i, j) => { const q = j*N+i; if (wet[q]) return C(.07,.27,.62); const s = slopes[q]/(slopes[q]+mean*1.6), c = place.col(H[q], lo+H[q]*(hi-lo), s, noise(i,j)); return c.multiplyScalar(Math.max(.55, Math.min(1.25, 1+(H[q]-S[q])*9))); };
    const put = (x, y, z, n, c) => { P.push(x,y,z); Nr.push(...n); Col.push(c.r,c.g,c.b); return P.length/3-1; };
    for (let cx=0;cx<G;cx++) for (let cz=0;cz<G;cz++){
      const X = i => -CR+i*d+(i === cx*cell ? eps : i === (cx+1)*cell ? -eps : 0), Z = j => -CR+j*d+(j === cz*cell ? eps : j === (cz+1)*cell ? -eps : 0), i0 = cx*cell, j0 = cz*cell, id = [];
      for (let j=0;j<=cell;j++) for (let i=0;i<=cell;i++){ const a = i0+i, b = j0+j, [gx,gz] = grad(a,b), l = Math.hypot(gx,1,gz); id.push(put(X(a), Y(b*N+a), Z(b), [-gx/l,1/l,-gz/l], colour(a,b))); }
      for (let j=0;j<cell;j++) for (let i=0;i<cell;i++){ const a = j*(cell+1)+i, b = a+1, c = a+cell+1, e = c+1; F.push(id[a],id[c],id[b], id[b],id[c],id[e]); }
      // the four sides: layers of rock below the surface
      const layer = (t, y) => { const k = names[f] === 'canyon' ? BANDS[Math.max(0,Math.min(8,Math.floor((y-y0-.09)/top*10.5)))].clone() : place.under.clone().multiplyScalar(1+.22*Math.sin(y*34)+.1*Math.sin(y*71)); return k.multiplyScalar(.85); };
      const side = (pt, n) => { for (let i=0;i<cell;i++){ const [x1,z1,q1] = pt(i), [x2,z2,q2] = pt(i+1), M = 9; for (let k=0;k<M;k++){ const a = k/M, b = (k+1)/M, h1 = Y(q1)-y0, h2 = Y(q2)-y0, c = layer(a, y0+(h1+h2)/2*(a+b)/2), v = [put(x1,y0+h1*a,z1,n,c),put(x2,y0+h2*a,z2,n,c),put(x2,y0+h2*b,z2,n,c),put(x1,y0+h1*b,z1,n,c)]; F.push(v[0],v[1],v[2], v[0],v[2],v[3]); } } };
      side(i => [X(i0+i),Z(j0),j0*N+i0+i],[0,0,-1]); side(i => [X(i0+i),Z(j0+cell),(j0+cell)*N+i0+i],[0,0,1]); side(j => [X(i0),Z(j0+j),(j0+j)*N+i0],[-1,0,0]); side(j => [X(i0+cell),Z(j0+j),(j0+j)*N+i0+cell],[1,0,0]);
      const u = place.under.clone().multiplyScalar(.6), v = [[i0,j0],[i0+cell,j0],[i0+cell,j0+cell],[i0,j0+cell]].map(([i,j]) => put(X(i),y0,Z(j),[0,-1,0],u)); F.push(v[0],v[1],v[2], v[0],v[2],v[3]);
    }
  }
  return cutMesh(new Float32Array(P), new Float32Array(Nr), new Float32Array(Col), Uint32Array.from(F));
}
