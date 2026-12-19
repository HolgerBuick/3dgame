// Geometry constants shared by the game and the motif generators.
export const SP = 1.25, SIZE = 1.1;       // slot pitch, cube edge
// Content is built for the SOLVED cube where the cells touch: pitch CP = SIZE, half extent CR.
// It is cut into cells without any gap, so in the solved cube every cut object joins up again seamlessly.
export const CP = SIZE, CR = 1.5*SIZE;
