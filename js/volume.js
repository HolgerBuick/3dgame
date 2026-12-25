import * as THREE from 'three';
import { SP, SIZE, GRID } from './consts.js';

// Real scan slices: every cell is a box whose faces show the scan itself (3D texture), so cut faces are genuine CT / MRI slices
export function makeVolume(buf, {win, seeMode, stepsU, slots}){
  const N = new Uint32Array(buf, 0, 1)[0], col = buf.byteLength >= 4 + N*N*N*4, data = new Uint8Array(buf, 4, N*N*N*(col ? 4 : 1)).slice();   // colour volumes (RGBA) or grey (1 byte)
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = col ? THREE.RGBAFormat : THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{vol:{value:tex}, uShift:{value:new THREE.Vector3()}, uMode:{value:seeMode % 3}, uRainbow:{value:seeMode >= 3 ? 1 : 0}, uHalf:{value:SIZE*0.996/2}, uUVWScale:{value:1/(GRID*SIZE)}, uDense:{value:18/GRID}, uSteps:stepsU, uWin:{value:new THREE.Vector2(...(win || [0.1, 0.75]))}},
    vertexShader:'attribute vec3 aUVW; varying vec3 vUVW; varying vec3 vN; varying vec3 vP; varying vec3 vRo; varying vec3 vL; void main(){ vUVW = aUVW; vP = position; vL = normalize((inverse(modelMatrix) * vec4(-0.55, 0.65, 0.55, 0.0)).xyz); vRo = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:`precision highp sampler3D; uniform sampler3D vol; uniform vec3 uShift; uniform int uMode; uniform int uRainbow; uniform float uHalf; uniform float uUVWScale; uniform float uDense; uniform vec2 uWin; uniform int uSteps; varying vec3 vL; varying vec3 vUVW; varying vec3 vN; varying vec3 vP; varying vec3 vRo;
      vec3 rainbow(float t){ float h = clamp(t, 0.0, 1.0) * 0.78; vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return k * mix(0.25, 1.0, smoothstep(0.0, 0.2, t)); }   // red, orange, yellow, green, blue, indigo, violet
      vec3 tint(vec3 c){ return uRainbow == 1 ? rainbow(dot(c, vec3(0.3, 0.55, 0.15))) : c; }
      vec3 samp(vec3 u){ vec3 q = clamp(u, 0.002, 0.998) - uShift; ${col ? 'return texture(vol, q).rgb;' : 'return texture(vol, q).rrr;'} }
      void main(){
        if (uMode == 0){ float l = 0.8 + 0.2 * max(dot(normalize(vN), normalize(vec3(0.3, 0.5, 0.8))), 0.0); gl_FragColor = vec4(tint(samp(vUVW)) * vec3(0.97, 0.98, 1.0) * l, 1.0); return; }
        // see-through: march through this little box; the darkest (or brightest) tissue is clear, the rest becomes translucent
        vec3 d = normalize(vP - vRo); vec3 inv = 1.0 / d; vec3 tb = (sign(d) * uHalf - vP) * inv; float tEx = max(min(tb.x, min(tb.y, tb.z)), 0.0);
        float dt = tEx / float(uSteps); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));      // every pixel starts a little deeper or shallower: no wood grain
         vec3 L = normalize(vL) * 0.016; vec3 acc = vec3(0.0); float A = 0.0;
        for (int s = 0; s < uSteps && A < 0.98; s++){
          float t = (float(s) + j) * dt; vec3 c = samp(vUVW + d * t * uUVWScale); float lum = dot(c, vec3(0.3, 0.55, 0.15));
          float o = uMode == 1 ? smoothstep(uWin.x, uWin.y, lum) : 1.0 - smoothstep(0.25, 0.9, lum);
          if (o < 0.01) continue;
          float slope = (lum - dot(samp(vUVW + d * t * uUVWScale + L), vec3(0.3, 0.55, 0.15))) * (uMode == 1 ? 1.0 : -1.0);     // tissue that thins out towards the light is lit, the other side lies in shadow
          float a = 1.0 - exp(-o * dt * uDense); acc += (1.0 - A) * a * tint(c) * clamp(0.92 + slope * 3.2, 0.3, 1.5); A += (1.0 - A) * a;
        }
        if (A < 0.004) discard; gl_FragColor = vec4(acc / A, A);
      }`});
  const geoms = slots.map(s => {
    const g = new THREE.BoxGeometry(SIZE*0.996, SIZE*0.996, SIZE*0.996), P = g.attributes.position, uvw = new Float32Array(P.count*3), c = s.clone().multiplyScalar(SIZE/SP);
    for (let k=0;k<P.count;k++){ uvw[k*3] = (c.x + P.getX(k))/(GRID*SIZE) + .5; uvw[k*3+1] = (c.y + P.getY(k))/(GRID*SIZE) + .5; uvw[k*3+2] = (c.z + P.getZ(k))/(GRID*SIZE) + .5; }
    g.setAttribute('aUVW', new THREE.BufferAttribute(uvw, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count*3), 3));
    g.userData.volume = g.userData.keep = true; return g;
  });
  return {material, geoms};
}
