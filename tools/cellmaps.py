# Turn the reference picture into the maps the relief needs: colour, cut out mask, depth and normals.
#   python3 tools/cellmaps.py cell.png terminal/assets/cell
# The places of the nucleus, mitochondria, Golgi and vesicles come from terminal/assets/cell/features.json.
# Depth is designed by hand from where things sit in the picture (dome, raised rim, nucleus sphere,
# mitochondria, vesicles) plus fine relief from the picture's own local contrast.
import sys, json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]
F = json.load(open(f'{out}/features.json'))
im = Image.open(src).convert('RGB')
N = im.size[0]
a = np.asarray(im).astype(np.float32) / 255
# --- mask: near white and connected to the border is background
bg = a.min(axis=2) > 0.93
lab, n = nd.label(bg)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
back = np.isin(lab, list(edge))
mask = (~back).astype(np.float32)
mask = nd.binary_opening(mask > 0.5, iterations=1).astype(np.float32)
mask = nd.gaussian_filter(mask, 0.9)
# colour: fill the background with the rim colour nearby so mip maps do not bleed white
col = a.copy()
idx = nd.distance_transform_edt(back, return_distances=False, return_indices=True)
col = col[idx[0], idx[1]]
# the colour at 2048, upscaled with Lanczos and sharpened a touch, so a close zoom stays crisp
BIG = 2048
cim = Image.fromarray((col * 255).astype(np.uint8)).resize((BIG, BIG), Image.LANCZOS)
cim = cim.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))
cim.save(f'{out}/cell.webp', quality=90, method=6)
Image.fromarray((mask * 255).astype(np.uint8)).resize((BIG, BIG), Image.LANCZOS).save(f'{out}/mask.png', optimize=True)
# --- depth at 512
M = 1024
small = np.asarray(im.resize((M, M), Image.LANCZOS)).astype(np.float32) / 255
ys, xs = np.mgrid[0:M, 0:M]
X = (xs + 0.5) / M * 2 - 1; Y = 1 - (ys + 0.5) / M * 2
R = np.hypot(X, Y)
z = 0.1 * np.sqrt(np.clip(1 - R * R, 0, 1))
rc, rw, rh = F['rim']
z += rh * np.exp(-((R - rc) / rw) ** 2)
def bump(cx, cy, rad, h):
    d2 = (X - cx) ** 2 + (Y - cy) ** 2
    return h * np.sqrt(np.clip(1 - d2 / rad ** 2, 0, 1))
def ell(cx, cy, la, lb, ang, h):
    c, s = np.cos(np.radians(ang)), np.sin(np.radians(ang))
    u = (X - cx) * c + (Y - cy) * s; v = -(X - cx) * s + (Y - cy) * c
    return h * np.sqrt(np.clip(1 - (u / la) ** 2 - (v / lb) ** 2, 0, 1))
nx, ny, nr, nh = F['nucleus']
z += bump(nx, ny, nr, nh)                              # nucleus
for (x, y, L, w, ang) in F['mito']:
    z += ell(x, y, L / 2, w / 2, ang, 0.07)            # mitochondria
gx, gy, gl, gw, ga = F['golgi']
z += ell(gx, gy, gl, gw, ga, 0.05)                     # Golgi
for x, y, rr, _ in F['vesicles']: z += bump(x, y, rr, rr * 0.8)
# colour coded organelles get a little lift
import colorsys
hsv = np.asarray(Image.fromarray((small * 255).astype(np.uint8)).convert('HSV')).astype(np.float32) / 255
H, S, Vv = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
inner = (R < 0.8)
blue = ((H > 190) & (H < 232) & (S > 0.5) & (Vv > 0.45) & inner).astype(np.float32)
red = (((H > 335) | (H < 8)) & (S > 0.55) & (Vv > 0.45) & inner).astype(np.float32)
mag = ((H > 290) & (H < 335) & (S > 0.5) & inner).astype(np.float32)
z += 0.045 * nd.gaussian_filter(blue, 2.5) + 0.045 * nd.gaussian_filter(red, 2.5) + 0.04 * nd.gaussian_filter(mag, 2)
# fine relief from the picture's local contrast: bright tubes stand up, dark gaps sink
lum = small @ np.array([0.299, 0.587, 0.114])
z += 0.035 * (nd.gaussian_filter(lum, 1.0) - nd.gaussian_filter(lum, 6.0))
z = nd.gaussian_filter(z, 1.0)
z[R > 1.06] = z[R > 1.06].min()
zmin, zmax = float(z.min()), float(z.max())
print('depth range', zmin, zmax)
Image.fromarray(((z - zmin) / (zmax - zmin) * 255).astype(np.uint8)).save(f'{out}/depth.png', optimize=True)
# normals in tangent space of a 2 x 2 plane, at 2048: the designed depth for the big shapes, plus the
# picture's own fine detail (every speck, bead and fold stands up a little) so a close zoom has crisp relief
zb = np.asarray(Image.fromarray(z.astype(np.float32)).resize((BIG, BIG), Image.BICUBIC))
lb = np.asarray(cim.convert('L')).astype(np.float32) / 255
zb = zb + 0.0035 * (nd.gaussian_filter(lb, 0.8) - nd.gaussian_filter(lb, 3.5)) + 0.004 * (nd.gaussian_filter(lb, 3.5) - nd.gaussian_filter(lb, 12))
d = 2 / BIG
gy, gx = np.gradient(zb, d)                              # rows go down the picture, so y flips
nx, ny, nzz = -gx, gy, np.ones_like(zb)
L = np.sqrt(nx ** 2 + ny ** 2 + nzz ** 2)
nrm = np.stack([nx / L, ny / L, nzz / L], -1) * 0.5 + 0.5
Image.fromarray((nrm * 255).astype(np.uint8)).save(f'{out}/normal.webp', quality=92, method=6)
print('set DEPTH in terminal/src/cell.js to', round(zmax - zmin, 4))
