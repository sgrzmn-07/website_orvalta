"""Turn a garment photo cut-out into a Design Studio shading map.

Usage: python3 scripts/studio/make_shading_map.py in.png out.webp [gamma]

in.png must be a white or light grey garment on a transparent background
(remove the background first, for example with rembg or Photoshop).
Mid grey in the output is the fabric's own colour; darker is fold shadow and
lighter is highlight. The studio lays any colour over it with a hard-light
blend, so the real folds stay. Needs Pillow, numpy and opencv-python-headless.
"""
import sys
import numpy as np
import cv2
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
gamma = float(sys.argv[3]) if len(sys.argv) > 3 else 1.3
HIGHLIGHT = 0.35  # how much brighter-than-average areas lighten dark colours

im = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
a = im[..., 3]
ys, xs = np.where(a > 8)
im = im[ys.min() - 3:ys.max() + 4, xs.min() - 3:xs.max() + 4]
a = im[..., 3]
L = (0.2126 * im[..., 0] + 0.7152 * im[..., 1] + 0.0722 * im[..., 2]) / 255
inner = cv2.erode((a > 250).astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
ref = float(np.percentile(L[inner], 60))
s = np.where(L < ref, 0.5 * (L / ref) ** gamma, 0.5 + 0.5 * HIGHLIGHT * (L - ref) / max(1e-3, 1 - ref))
g = np.clip(s * 255, 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([g, g, g, a.astype(np.uint8)])).save(dst, lossless=True, quality=100, method=6)
print(f'{dst}: {g.shape[1]} x {g.shape[0]} px')
