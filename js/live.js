// Draws the living parts of a picture (see js/living.js). All 27 pieces share one mesh; each piece shows only what is inside its own box at that moment.
import * as THREE from '../vendor/three.module.min.js';
import { CR, GRID, CELL, cellCentre } from './consts.js';

const ROW = 17, tex = {value:null}, clock = {value:0};
// position, turn and bend of every part come from a small texture (3 texels per part)
const mat = new THREE.MeshPhongMaterial({vertexColors:true, specular:0xaaaaaa, shininess:80, side:THREE.DoubleSide});
mat.onBeforeCompile = sh => {
  sh.uniforms.partTex = tex; sh.uniforms.partTime = clock;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute float part; attribute vec4 cell; uniform highp sampler2D partTex; uniform float partTime; varying vec4 vIn;
      vec3 turnBy(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }`)
    .replace('#include <beginnormal_vertex>', `int row = int(part + .5);
      vec4 pPos = texelFetch(partTex, ivec2(0, row), 0), pRot = texelFetch(partTex, ivec2(1, row), 0), pWave = texelFetch(partTex, ivec2(2, row), 0);
      vec3 objectNormal = turnBy(pRot, normal);`)
    .replace('#include <begin_vertex>', `vec3 transformed = position; float ph = partTime*pWave.w + pPos.w;
      if (pWave.x > 3.5) transformed.y += pWave.y*abs(position.z)*sin(ph - abs(position.z)*pWave.z);
      else if (pWave.x > 2.5) transformed.xz *= 1. + pWave.y*sin(ph + position.y*pWave.z)*(position.y < 0. ? .6 : 1. - .5*smoothstep(0., .3, position.y));
      else if (pWave.x > 1.5) transformed.xz += pWave.y*position.y*position.y*vec2(sin(ph - position.y*pWave.z), cos(ph*.8 - position.y*pWave.z));
      else if (pWave.x > .5) transformed.z += pWave.y*sin(ph + position.x*pWave.z)*smoothstep(.35, -.45, position.x*pWave.z/3.4);
      transformed = turnBy(pRot, transformed) + pPos.xyz; vIn = vec4(transformed - cell.xyz, cell.w); transformed = vIn.xyz;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vIn;')
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (max(abs(vIn.x), max(abs(vIn.y), abs(vIn.z))) > vIn.w) discard;')
    // where a wall cuts a part one looks at its inside: filled with a flat, slightly dull colour it looks solid
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), .3)*.72 + .04;');
};

export function makeLive(d){
  const G = GRID, L = CELL;
  const n = d.ranges.length/2, data = new Float32Array(n*12), shared = {position:new THREE.BufferAttribute(d.pos, 3), normal:new THREE.BufferAttribute(d.nor, 3, true), color:new THREE.BufferAttribute(d.col, 3, true), part:new THREE.BufferAttribute(d.ids, 1)}, index = new THREE.BufferAttribute(d.idx, 1);
  const T = new THREE.DataTexture(data, 3, n, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true;
  const box = (x, y, z, half) => { const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 1; g.setIndex(index); for (const k in shared) g.setAttribute(k, shared[k]); g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array([x,y,z,half]), 4)); const m = new THREE.Mesh(g, [mat]); m.frustumCulled = false; m.raycast = () => {}; return m; };
  const cells = Array.from({length:G*G*G}, (_, s) => { const m = box(cellCentre(Math.floor(s/(G*G))), cellCentre(Math.floor(s/G)%G), cellCentre(s%G), L/2); m.scale.setScalar(G/3); return m; }), whole = box(0, 0, 0, CR); whole.geometry.addGroup(0, d.idx.length, 0);
  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3(), Y = new THREE.Vector3(0,1,0), Z = new THREE.Vector3(0,0,1), yaw = new Float32Array(n);
  const at = (o, k, f, v) => { f = ((f % k) + k) % k; const i = Math.floor(f), a = (o+i)*3, b = (o+(i+1)%k)*3, w = f-i, P = d.paths; return v.set(P[a]+(P[b]-P[a])*w, P[a+1]+(P[b+1]-P[a+1])*w, P[a+2]+(P[b+2]-P[a+2])*w); };
  let time = 0;
  const live = {cells, whole, parts:n, tris:d.idx.length/3, get time(){ return time; }, where:i => [data[i*12], data[i*12+1], data[i*12+2]],
    step(dt){
      time += dt; clock.value = time % 6283.18; for (const c of cells) c.geometry.clearGroups();
      for (let i=0;i<n;i++){
        const I = i*ROW, F = d.info, o = d.pathAt[F[I]*2], k = d.pathAt[F[I]*2+1], period = F[I+1], u = k > 1 && period ? F[I+2] + time/period : 0, f = u*k, mode = F[I+3], R = F[I+5], j = i*12;
        at(o, k, f, pos); if (k > 1 && mode !== 2){ at(o, k, f+k*.008, dir).sub(at(o, k, f-k*.008, ax)); if (period < 0) dir.negate(); const h = Math.hypot(dir.x, dir.z); if (h > .15*dir.length()) yaw[i] = Math.atan2(-dir.z, dir.x); q.setFromAxisAngle(Y, yaw[i]); if (mode === 0) q.multiply(q2.setFromAxisAngle(Z, Math.atan2(dir.y, h || 1e-6)*.7)); else q.multiply(q2.setFromAxisAngle(Z, -(u % 1)*Math.max(1, Math.round(F[I+4]))*Math.PI*2)); }
        else if (mode === 2 && F[I+4]) q.setFromAxisAngle(ax.set(F[I+10], F[I+11], F[I+12]), (time/F[I+4] % 1)*Math.PI*2); else q.identity();
        q.multiply(q2.set(F[I+13], F[I+14], F[I+15], F[I+16]));
        data[j] = pos.x; data[j+1] = pos.y; data[j+2] = pos.z; data[j+3] = i*1.7; data[j+4] = q.x; data[j+5] = q.y; data[j+6] = q.z; data[j+7] = q.w; for (let c=0;c<4;c++) data[j+8+c] = F[I+6+c];
        // only the boxes this part touches draw it
        const lo = v => Math.max(0, Math.floor((v-R+CR)/L)), hi = v => Math.min(G-1, Math.floor((v+R+CR)/L));
        for (let x=lo(pos.x); x<=hi(pos.x); x++) for (let y=lo(pos.y); y<=hi(pos.y); y++) for (let z=lo(pos.z); z<=hi(pos.z); z++) cells[(x*G+y)*G+z].geometry.addGroup(d.ranges[i*2], d.ranges[i*2+1], 0);
      }
      T.needsUpdate = true; tex.value = T;
    },
    dispose(){ for (const c of [...cells, whole]) c.geometry.dispose(); T.dispose(); }};
  live.step(0); return live;
}
