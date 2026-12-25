// Background thread: works out the pictures, so the game never freezes and can show how far it is.
import { generate } from './generate.js';
import { buildScan } from './scanmesh.js';
import { buildRelief } from './relief.js';
import { setGrid } from './consts.js';
import { cutProgress, packCells } from './motifs.js';

onmessage = e => {
  const {id, motif, seed, scan, grid} = e.data; setGrid(grid);
  let last = 0; cutProgress.report = f => { const t = performance.now(); if (t - last > 40){ last = t; postMessage({id, progress:f}); } };
  try {
    const {geoms, mat, live} = scan ? {geoms:scan.relief ? buildRelief(scan.buf, scan.relief) : buildScan(scan.buf, scan.color, scan.rot, scan.fill), mat:'brainMat'} : generate(motif, seed);
    const cells = packCells(geoms);
    postMessage({id, cells, mat, live}, [...cells.flatMap(c => c ? c.map(a => a.buffer) : []), ...(live ? Object.values(live).map(a => a.buffer) : [])]);
  } catch (err){ postMessage({id, error:String(err)}); }
};
postMessage({ready:true});
