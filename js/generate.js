// One entry for all generated motifs, used by the background thread (genworker.js) and, where that is not available, by the page itself.
import * as M from './motifs.js';
import * as S from './scenes.js';
import * as S2 from './scenes2.js';
import * as S3 from './scenes3.js';
import * as S4 from './scenes4.js';
import * as LV from './living.js';
import * as T from './mathmotifs.js';
import * as T3 from './mathmotifs3.js';
import * as T2 from './mathmotifs2.js';

export const GENERATORS = {planet:M.generatePlanet, lego:S.generateLegoScene, plants:S2.generateGarden, christmas:S2.generateChristmas, fair:S2.generateFair, fruit:S2.generateFruit, music:S2.generateMusic, egypt:S3.generateEgypt, farm:S3.generateFarm, marbles:S4.generateMarbles, ski:S4.generateSki, japan:S4.generateJapan, cell:S4.generateCell, sea:LV.generateSea, orrery:LV.generateOrrery, rubik:T.generateRubik, lattice:S.generateMolecules, knot:T3.generateKnots, foam:T3.generateFoam, romanesco:T3.generateRomanesco, shells:T3.generateShells, klein:T3.generateKlein, orbitals:T3.generateOrbitals, hilbert:T.generateHilbert, gyroid:T2.generateGyroid, attractor:T2.generateAttractor, hopf:T2.generateHopf, fractaltree:T2.generateFractalTree, platonic:T2.generatePlatonic,
  forest:S.generateForest, fish:S.generateFish, town:S.generateTown, coral:S.generateReef, pipes:S.generatePipeworks, castle:S.generateCastle, voxel:S.generateBlocks, bigcrystals:S.generateDruse, space:S.generateSpace,
  octopus:S.generateOctopus, ship:S.generateShip, train:S.generateTrain, clockwork:S.generateClockwork, volcano:S.generateVolcano};
export const MATERIALS = {brainMat:M.brainMat, pebbleMat:M.pebbleMat, beadMat:M.beadMat, gemMat:M.gemMat, planetMat:M.planetMat, legoMat:M.legoMat, plantMat:M.plantMat};

export function seededRandom(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// same seed = the very same picture again (for saved games). Returns the 27 geometries and the NAME of the material.
export function generate(motif, seed){
  const real = Math.random; Math.random = seededRandom(seed);
  try {
    const [geoms, mat, live] = GENERATORS[motif] ? GENERATORS[motif]() : M.generateBlobs(M.BLOB_CFG[motif] ? motif : 'pebbles');
    return {geoms, live, mat:Object.keys(MATERIALS).find(k => MATERIALS[k] === mat)};
  } finally { Math.random = real; }
}
