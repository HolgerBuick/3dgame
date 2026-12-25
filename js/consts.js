// Geometry constants shared by the game and the motif generators.
export const SP = 1.25, SIZE = 1.1;       // slot pitch, cube edge
// Content is built for the SOLVED cube where the cells touch: pitch CP = SIZE, half extent CR.
// It is cut into cells without any gap, so in the solved cube every cut object joins up again seamlessly.
export const CP = SIZE, CR = 1.5*SIZE;

// How many cubes one edge has: 3 (27 cubes) or 2 (8 cubes). Pictures always fill the same space -CR..CR; only the cuts differ.
// CELL is the edge of one cut cell in that space. The cells are then resized by GRID/3, so that every cube has the edge SIZE.
export let GRID = 3, CELL = CP;
export const setGrid = n => { GRID = n === 2 ? 2 : 3; CELL = GRID === 3 ? CP : 2*CR/GRID; };
export const cellCentre = i => (i - (GRID-1)/2)*CELL;
