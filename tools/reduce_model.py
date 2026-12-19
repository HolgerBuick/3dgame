#!/usr/bin/env python3
"""Reduce a big binary STL (e.g. from Wikimedia Commons) to a small mesh for the web game.

Usage: python3 tools/reduce_model.py input.stl models/brain.bin [target_triangles=60000]

Output (little endian): uint32 nVerts, uint32 nTris, float32[nVerts*3], uint32[nTris*3]
The mesh is centered and scaled so its longest side is 1.0.
Requires: pip install numpy fast-simplification
"""
import os, sys, struct, numpy as np, fast_simplification

src, dst = sys.argv[1], sys.argv[2]
target = int(sys.argv[3]) if len(sys.argv) > 3 else 60000

raw = np.fromfile(src, dtype=np.uint8)
n = struct.unpack('<I', raw[80:84].tobytes())[0]
if 84 + n * 50 != raw.size:
    sys.exit('Not a binary STL (ASCII STL is not supported).')
rec = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
tris = np.frombuffer(raw[84:].tobytes(), dtype=rec)['v'].reshape(-1, 3)   # (n*3, 3)
print(f'{n} triangles read')

# weld identical vertices
verts, inv = np.unique(np.round(tris, 4), axis=0, return_inverse=True)
faces = inv.reshape(-1, 3).astype(np.int32)
print(f'{len(verts)} unique vertices after welding')

ratio = max(0.0, 1.0 - target / len(faces))
v2, f2 = fast_simplification.simplify(verts.astype(np.float32), faces, target_reduction=ratio)
print(f'reduced to {len(f2)} triangles, {len(v2)} vertices')

lo, hi = v2.min(0), v2.max(0)
v2 = (v2 - (lo + hi) / 2) / (hi - lo).max()          # center, longest side = 1

os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
with open(dst, 'wb') as f:
    f.write(struct.pack('<II', len(v2), len(f2)))
    f.write(v2.astype('<f4').tobytes())
    f.write(f2.astype('<u4').tobytes())
print(f'wrote {dst}: {(8 + len(v2)*12 + len(f2)*12) / 1e6:.2f} MB')
