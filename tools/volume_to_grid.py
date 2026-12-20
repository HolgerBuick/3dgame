#!/usr/bin/env python3
"""Turn a CT / MRI volume (NIfTI) into a small 8-bit 3D grid for the game: every pixel of every cut face is a real scan value.

Usage: python3 tools/volume_to_grid.py scan.nii.gz models/name.vol [--size=128] [--lo=-160 --hi=240] [--gamma=1.0] [--aspect=0] [--inset=0.12]
  --lo/--hi   window in the scan's units (CT: Hounsfield, e.g. -160..240 soft tissue, -200..1500 bone); default: 1st..99.5th percentile
Output: uint32 N, then N*N*N bytes (index = x + y*N + z*N*N; x = left->right, y = bottom->top, z = back->front as seen from the front of the patient).
Requires: pip install numpy scipy nibabel
"""
import struct, sys
import numpy as np, nibabel as nib
from scipy import ndimage

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
src, dst = args[0], args[1]
N = int(opts.get('size', 128)); gamma = float(opts.get('gamma', 1.0))

img = nib.as_closest_canonical(nib.load(src))                  # axes: x towards the patient's right, y anterior, z superior
vol = np.asarray(img.dataobj, dtype=np.float32)
if vol.ndim > 3: vol = vol[..., 0]
sp = np.array(img.header.get_zooms()[:3], dtype=float)
lo = float(opts['lo']) if 'lo' in opts else float(np.percentile(vol, 1))
hi = float(opts['hi']) if 'hi' in opts else float(np.percentile(vol, 99.5))
print(f'volume {vol.shape}, spacing {sp}, window {lo:.0f} .. {hi:.0f}')

g = np.clip((vol - lo) / (hi - lo), 0, 1) ** gamma
mask = ndimage.binary_opening(g > 0.12, iterations=2)          # crop to the body / head (largest connected piece: no table, cables or noise)
lab, nl = ndimage.label(mask)
if nl > 1: mask = lab == (1 + int(np.argmax(ndimage.sum(mask, lab, range(1, nl + 1)))))
if mask.any():
    idx = np.where(mask); sl = tuple(slice(int(i.min()), int(i.max()) + 1) for i in idx)
    g = g[sl]; sp_dims = np.array(g.shape) * sp
else:
    sp_dims = np.array(g.shape) * sp
inset = float(opts.get('inset', 0.12))                         # cut inside the body: the faces of the block then show real cross-sections, not the air around it
if inset > 0:
    cut = [int(round(n * inset)) for n in g.shape]
    g = g[cut[0]:g.shape[0]-cut[0], cut[1]:g.shape[1]-cut[1], cut[2]:g.shape[2]-cut[2]]; sp_dims = np.array(g.shape) * sp
a = np.transpose(g, (1, 2, 0))[:, :, ::-1]                      # -> (front/back, up, left/right): the order of a 3D texture (depth, height, width)
ext = np.array([sp_dims[1], sp_dims[2], sp_dims[0]])
aspect = float(opts.get('aspect', 0.0))                     # 0 = stretch to fill the whole cube (every outer face then shows tissue), 1 = keep proportions
tgt = np.maximum(8, np.round(N * (ext / ext.max()) ** aspect)).astype(int)
a = ndimage.zoom(a, tgt / np.array(a.shape), order=1)
out = np.zeros((N, N, N), dtype=np.float32)
o = (N - np.array(a.shape)) // 2
out[o[0]:o[0] + a.shape[0], o[1]:o[1] + a.shape[1], o[2]:o[2] + a.shape[2]] = a
b = np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)
with open(dst, 'wb') as f:
    f.write(struct.pack('<I', N)); f.write(b.tobytes())
print(f'wrote {dst}: {(4 + b.size) / 1e6:.2f} MB, filled shape {a.shape}')
