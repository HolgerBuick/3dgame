#!/usr/bin/env python3
"""Turn a medical scan volume (CT / MRI) into a surface mesh (binary STL), ready for tools/reduce_model.py.

Usage: python3 tools/volume_to_stl.py scan.nii.gz out.stl [threshold=300] [--keep=largest|all] [--sigma=1.0] [--game=1]
       python3 tools/volume_to_stl.py dicom_folder_or_zip out.stl 300

threshold: iso value in the scan's own units (CT: Hounsfield units, about 300 = bone, -300 = skin/air boundary).
Input: NIfTI (.nii, .nii.gz), or a folder / .zip of DICOM slices.
Requires: pip install numpy scipy scikit-image nibabel pydicom
"""
import glob, os, struct, sys, tempfile, zipfile
import numpy as np
from scipy import ndimage
from skimage import measure

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
src, dst = args[0], args[1]
thr_arg = args[2] if len(args) > 2 else '300'          # a number in scan units, or e.g. 20% = 20 percent of the 99.5th percentile (MRI)
sigma = float(opts.get('sigma', 1.0))
keep = opts.get('keep', 'largest')
game = opts.get('game', '1') == '1'                     # output axes as the game wants them: x left-right, y up, z towards the viewer (patient seen from the front)

def load_dicom(folder):
    import pydicom
    files = [f for f in glob.glob(os.path.join(folder, '**', '*'), recursive=True) if os.path.isfile(f)]
    sl = []
    for f in files:
        try: d = pydicom.dcmread(f, force=True); _ = d.pixel_array; sl.append(d)
        except Exception: pass
    if not sl: sys.exit('No DICOM slices found.')
    sl.sort(key=lambda d: float(d.ImagePositionPatient[2]) if 'ImagePositionPatient' in d else int(d.InstanceNumber))
    vol = np.stack([d.pixel_array.astype(np.float32) * float(getattr(d, 'RescaleSlope', 1)) + float(getattr(d, 'RescaleIntercept', 0)) for d in sl], axis=-1)
    ps = [float(v) for v in sl[0].PixelSpacing]
    dz = abs(float(sl[1].ImagePositionPatient[2]) - float(sl[0].ImagePositionPatient[2])) if len(sl) > 1 else float(getattr(sl[0], 'SliceThickness', 1))
    return vol, (ps[0], ps[1], dz)

if src.lower().endswith('.zip'):
    tmp = tempfile.mkdtemp(); zipfile.ZipFile(src).extractall(tmp); src = tmp
if os.path.isdir(src):
    vol, spacing = load_dicom(src)
else:
    import nibabel as nib
    img = nib.as_closest_canonical(nib.load(src)) if game else nib.load(src); vol = np.asarray(img.dataobj, dtype=np.float32); spacing = tuple(float(s) for s in img.header.get_zooms()[:3])
    if vol.ndim > 3: vol = vol[..., 0]
print(f'volume {vol.shape}, spacing {spacing}, value range {vol.min():.0f} .. {vol.max():.0f}')

thr = float(np.percentile(vol, 99.5)) * float(thr_arg[:-1]) / 100 if thr_arg.endswith('%') else float(thr_arg)
if sigma > 0: vol = ndimage.gaussian_filter(vol, sigma)
mask = vol > thr
if keep == 'largest':                                   # drop scanner table, noise and loose bits
    lab, n = ndimage.label(mask)
    if n > 1:
        sizes = ndimage.sum(mask, lab, range(1, n + 1)); mask = lab == (1 + int(np.argmax(sizes)))
        vol = np.where(ndimage.binary_dilation(mask, iterations=2), vol, vol.min())
vol = np.pad(vol, 1, constant_values=vol.min())          # close the surface at the border of the scan
verts, faces, _, _ = measure.marching_cubes(vol, level=thr, spacing=spacing)
print(f'{len(faces)} triangles')

if game: verts = np.stack([-verts[:, 0], verts[:, 2], verts[:, 1]], axis=1)     # (right, anterior, superior) -> (left-right, up, front)
tri = verts[faces].astype('<f4')
n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
rec = np.zeros(len(faces), dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]))
rec['n'] = n; rec['v'] = tri
with open(dst, 'wb') as f:
    f.write(b'volume_to_stl'.ljust(80, b'\0')); f.write(struct.pack('<I', len(faces))); f.write(rec.tobytes())
print(f'wrote {dst}')
