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
raw = np.asarray(img.dataobj)
rgb = raw.dtype.names is not None                              # colour volume (e.g. Visible Human cryosections): R, G, B channels
if rgb:
    raw = raw.reshape(raw.shape[:3]); chans = [raw[c].astype(np.float32) for c in raw.dtype.names]; vol = sum(chans) / len(chans)
else:
    vol = raw.astype(np.float32)
    if vol.ndim > 3: vol = vol[..., 0]
    chans = [vol]
sp = np.array(img.header.get_zooms()[:3], dtype=float)
lo = float(opts['lo']) if 'lo' in opts else float(np.percentile(vol, 1))
hi = float(opts['hi']) if 'hi' in opts else float(np.percentile(vol, 99.5))
if rgb: lo, hi = 0.0, 255.0
print(f'volume {vol.shape}, spacing {sp}, window {lo:.0f} .. {hi:.0f}')

g = np.clip((vol - lo) / (hi - lo), 0, 1) ** gamma
mask = ndimage.binary_opening(g > 0.12, iterations=2)          # crop to the body / head (largest connected piece: no table, cables or noise)
lab, nl = ndimage.label(mask)
if nl > 1: mask = lab == (1 + int(np.argmax(ndimage.sum(mask, lab, range(1, nl + 1)))))
sl = (slice(None),) * 3
if mask.any():
    idx = np.where(mask); sl = tuple(slice(int(i.min()), int(i.max()) + 1) for i in idx)
inset = float(opts.get('inset', 0.12))                         # cut inside the body: the faces of the block then show real cross-sections, not the air around it
aspect = float(opts.get('aspect', 0.0))                     # 0 = stretch to fill the whole cube (every outer face then shows tissue), 1 = keep proportions
def prep(ch):
    g = np.clip((ch - lo) / (hi - lo), 0, 1) ** gamma
    g = g[sl]
    if inset > 0:
        cut = [int(round(n * inset)) for n in g.shape]
        g = g[cut[0]:g.shape[0]-cut[0], cut[1]:g.shape[1]-cut[1], cut[2]:g.shape[2]-cut[2]]
    dims = np.array(g.shape) * sp
    a = np.transpose(g, (1, 2, 0))[:, :, ::-1]                  # -> (front/back, up, left/right): the order of a 3D texture (depth, height, width)
    ext = np.array([dims[1], dims[2], dims[0]])
    tgt = np.maximum(8, np.round(N * (ext / ext.max()) ** aspect)).astype(int)
    a = ndimage.zoom(a, tgt / np.array(a.shape), order=1)
    out = np.zeros((N, N, N), dtype=np.float32)
    o = (N - np.array(a.shape)) // 2
    out[o[0]:o[0] + a.shape[0], o[1]:o[1] + a.shape[1], o[2]:o[2] + a.shape[2]] = a
    return np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8), a.shape
res = [prep(c) for c in chans]; a_shape = res[0][1]
if rgb: b = np.stack([r[0] for r in res] + [np.full((N, N, N), 255, np.uint8)], axis=-1)   # RGBA, texel order x fastest
else: b = res[0][0]
with open(dst, 'wb') as f:
    f.write(struct.pack('<I', N)); f.write(b.tobytes())
print(f'wrote {dst}: {(4 + b.size) / 1e6:.2f} MB, filled shape {a_shape}')
