// A puzzle from the player's own picture. It stays on the device (a tiny copy in localStorage) and is never sent anywhere.
// The picture is split by brightness into three planes, like a paper theatre: dark at the back, medium in the middle,
// bright at the front. Looking straight at the cube the planes add up to the whole picture again; every cube holds different dots.
import * as THREE from '../vendor/three.module.min.js';
import { CP, CR, GRID } from './consts.js';
import { cutMesh } from './motifs.js';

const N = 60, KEY = 'cubeswap-photo', EYE = 11;       // EYE: usual distance of the camera                 // dots per side; 60 = 3 cubes of 20
export const photoMat = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide});      // no lights: the colours of the photo stay as they are
export const hasPhoto = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const loadImage = src => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error('not a picture')); i.src = src; });

// keeps the middle square of the picture, small
export async function storePhoto(file){
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url), side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
    x.drawImage(img, (img.naturalWidth - side)/2, (img.naturalHeight - side)/2, side, side, 0, 0, N, N);
    localStorage.setItem(KEY, c.toDataURL('image/png'));
  } finally { URL.revokeObjectURL(url); }
}

export async function photoPieces(){
  const img = await loadImage(localStorage.getItem(KEY)), c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', {willReadFrequently:true}); x.drawImage(img, 0, 0); const data = x.getImageData(0, 0, N, N).data;
  const lum = i => .3*data[i*4] + .59*data[i*4+1] + .11*data[i*4+2], plane = new Uint8Array(N*N), G = GRID, part = N/G;
  // the planes are formed inside each column of cubes, so that none of the cubes stays empty
  for (let bx=0;bx<G;bx++) for (let by=0;by<G;by++){
    const ids = []; for (let j=0;j<part;j++) for (let i=0;i<part;i++) ids.push((by*part + j)*N + bx*part + i);
    ids.sort((a, b) => lum(a) - lum(b) || a - b).forEach((id, k) => plane[id] = Math.floor(G*k/ids.length));
  }
  const P = [], Nr = [], Col = [], F = [], d = 2*CR/N, gap = .001, thick = .05, col = new THREE.Color();
  const quad = (pts, n, c) => { const at = P.length/3; for (const p of pts){ P.push(...p); Nr.push(...n); Col.push(c.r, c.g, c.b); } F.push(at, at+1, at+2, at, at+2, at+3); };
  for (let j=0;j<N;j++) for (let i=0;i<N;i++){
    const id = j*N+i, z = (plane[id]-(G-1)/2)*CP*.52, k = (EYE - z)/EYE, z0 = z - thick, z1 = z + thick;      // the planes stay close together, and each is sized so that they fit for the eye
    const x0 = (-CR + i*d + gap)*k, x1 = (-CR + (i+1)*d - gap)*k, y1 = (CR - j*d - gap)*k, y0 = (CR - (j+1)*d + gap)*k;
    col.setRGB(data[id*4]/255, data[id*4+1]/255, data[id*4+2]/255, THREE.SRGBColorSpace).lerp(new THREE.Color(1,1,1), .015);      // pure black stays visible on the dark background
    const side = col.clone().multiplyScalar(.6);
    quad([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]], [0,0,1], col); quad([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]], [0,0,-1], col);
    quad([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]], [-1,0,0], side); quad([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]], [1,0,0], side);
    quad([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]], [0,1,0], side); quad([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]], [0,-1,0], side);
  }
  return cutMesh(new Float32Array(P), new Float32Array(Nr), new Float32Array(Col), Uint32Array.from(F));
}
