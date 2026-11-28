# Read the parts of the cell out of the reference picture, so the 3D layer on top of it sits exactly where
# the picture draws them: golden beads and the strings between them, the raspberry clusters, the granules
# of the nucleus, the white specks on the ER, and a scatter of molecules in the picture's own colours.
#   python3 tools/cellpoints.py cell.png terminal/assets/cell
# Writes points.json in the cell's own units (the 2 x 2 plane), with z read off depth.png.
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]
F = json.load(open(f'{out}/features.json'))
DEPTH = float(sys.argv[3]) if len(sys.argv) > 3 else 0.3626
im = Image.open(src).convert('RGB'); N = im.size[0]
rgb = np.asarray(im).astype(np.float32) / 255
hsv = np.asarray(im.convert('HSV')).astype(np.float32) / 255
H, S, V = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
ys, xs = np.mgrid[0:N, 0:N]
X = (xs + 0.5) / N * 2 - 1; Y = 1 - (ys + 0.5) / N * 2
R = np.hypot(X, Y)
dep = np.asarray(Image.open(f'{out}/depth.png').convert('L')).astype(np.float32) / 255
def zat(x, y):
    M = dep.shape[0]; u = (x + 1) / 2 * M - 0.5; v = (1 - y) / 2 * M - 0.5
    return float(nd.map_coordinates(dep, [[v], [u]], order=1)[0]) * DEPTH
def px(x, y): return int(np.clip((1 - y) / 2 * N, 0, N - 1)), int(np.clip((x + 1) / 2 * N, 0, N - 1))
def col(x, y):
    r, c = px(x, y); a = rgb[max(0, r - 1):r + 2, max(0, c - 1):c + 2].reshape(-1, 3).mean(0)
    return '%02x%02x%02x' % tuple(int(v * 255) for v in a)
rnd = np.random.default_rng(7)
nx_, ny_, nr_ = F['nucleus'][:3]
inNuc = np.hypot(X - nx_, Y - ny_) < nr_ * 1.0
def inOrg(x, y):
    for (mx, my, L, w, a) in F['mito']:
        c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); u = (x - mx) * c + (y - my) * s; v = -(x - mx) * s + (y - my) * c
        if (u / (L / 2 * 1.1)) ** 2 + (v / (w / 2 * 1.15)) ** 2 < 1: return True
    gx, gy, gl, gw, ga = F['golgi']; c, s = np.cos(np.radians(ga)), np.sin(np.radians(ga))
    u = (x - gx) * c + (y - gy) * s; v = -(x - gx) * s + (y - gy) * c
    if (u / gl) ** 2 + (v / gw) ** 2 < 1: return True
    for (vx, vy, vr, _) in F['vesicles']:
        if np.hypot(x - vx, y - vy) < vr * 1.1: return True
    return False
inner = R < 0.84
outj = {}

# golden beads: small bright yellow orange blobs; their centres, sizes and colours
gold = (H > 22) & (H < 58) & (S > 0.5) & (V > 0.72) & inner & ~inNuc
lab, n = nd.label(gold)
idx = np.arange(1, n + 1)
area = nd.sum(gold, lab, idx); cy_, cx_ = np.array(nd.center_of_mass(gold, lab, idx)).T
beads = []
for a, r, c in zip(area, cy_, cx_):
    if a < 4 or a > 90: continue
    x, y = (c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2
    if inOrg(x, y): continue
    beads.append([x, y, np.sqrt(a / np.pi) / N * 2])
beads = np.array(beads)
# strings: join each bead to its nearest neighbours that are close, so they read as chains
links = set()
for i, (x, y, _) in enumerate(beads):
    d = np.hypot(beads[:, 0] - x, beads[:, 1] - y); d[i] = 9
    for j in np.argsort(d)[:2]:
        if d[j] < 0.05: links.add((min(i, j), max(i, j)))
outj['beads'] = [[round(float(x), 4), round(float(y), 4), round(zat(x, y), 4), round(float(max(0.0035, min(0.011, r * 1.1))), 4), col(x, y)] for x, y, r in beads]
outj['links'] = [[int(i), int(j)] for i, j in sorted(links)]

# raspberry clusters: big pink to purple blobs outside the nucleus, bumpy inside (the glass vesicles are smooth)
mag = (H > 268) & (H < 352) & (S > 0.4) & (V > 0.28) & inner & ~inNuc
mag = nd.binary_opening(nd.binary_closing(mag, iterations=2), iterations=2)
mean = nd.uniform_filter(V, 7); rough = np.sqrt(np.maximum(0, nd.uniform_filter(V * V, 7) - mean * mean))
lab, n = nd.label(mag); idx = np.arange(1, n + 1)
area = nd.sum(mag, lab, idx); com = nd.center_of_mass(mag, lab, idx); rgh = nd.mean(rough, lab, idx)
def bright(lab, k):
    m = lab == k; v = V[m]; px_ = rgb[m][v >= np.percentile(v, 65)].mean(0)
    return '%02x%02x%02x' % tuple(int(min(1, c) * 255) for c in px_)
clusters = []
for k, (a, (r, c), g) in enumerate(zip(area, com, rgh)):
    if a < 220 or g < 0.085: continue
    x, y = (c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2
    if inOrg(x, y) or np.hypot(x, y) > 0.74: continue
    rad = np.sqrt(a / np.pi) / N * 2
    # the colour of the cluster: its bright bumps, not the shade between them
    clusters.append([round(float(x), 4), round(float(y), 4), round(zat(x, y), 4), round(float(min(0.1, rad)), 4), bright(lab, k + 1)])
outj['clusters'] = clusters

# the nucleus: granules on its bright mesh, in the colours under them
ncand = np.argwhere(inNuc & (V > 0.62) & (S > 0.35))
pick = ncand[rnd.choice(len(ncand), min(900, len(ncand)), replace=False)]
outj['chroma'] = [[round(float(x), 4), round(float(y), 4), round(zat(x, y), 4), col(x, y)] for r, c in pick for x, y in [((c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2)]]

# the ER: white specks on the blue folds, and points along the blue for the flow in the lumen
blue = (H > 185) & (H < 240) & (S > 0.45) & (V > 0.4) & inner & ~inNuc
white = (S < 0.3) & (V > 0.85) & inner
wb = white & nd.binary_dilation(blue, iterations=3)
lab, n = nd.label(wb); com = nd.center_of_mass(wb, lab, np.arange(1, n + 1))
er = []
for (r, c) in com:
    x, y = (c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2
    if not inOrg(x, y): er.append([round(float(x), 4), round(float(y), 4), round(zat(x, y), 4)])
outj['erdots'] = [er[i] for i in sorted(rnd.choice(len(er), min(700, len(er)), replace=False))]
bc = np.argwhere(nd.binary_erosion(blue, iterations=2))
pick = bc[rnd.choice(len(bc), min(900, len(bc)), replace=False)]
outj['erflow'] = [[round(float(x), 4), round(float(y), 4), round(zat(x, y), 4)] for r, c in pick for x, y in [((c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2)]]

# molecules: a scatter over the whole inside, in the picture's colours, brightest first
mc = np.argwhere(inner & (V > 0.5) & (S > 0.4))
pick = mc[rnd.choice(len(mc), 1800, replace=False)]
outj['mol'] = [[round(float(x), 4), round(float(y), 4), round(zat(x, y), 4), col(x, y)] for r, c in pick for x, y in [((c + 0.5) / N * 2 - 1, 1 - (r + 0.5) / N * 2)]]

json.dump(outj, open(f'{out}/points.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in outj.items()})
# a check picture: every point drawn over the reference
dbg = im.copy().convert('RGB'); from PIL import ImageDraw; d = ImageDraw.Draw(dbg)
P = lambda x, y: ((x + 1) / 2 * N, (1 - y) / 2 * N)
for x, y, z, r, c in outj['beads']: a, b = P(x, y); d.ellipse([a - 3, b - 3, a + 3, b + 3], outline=(255, 255, 0))
for i, j in outj['links']: d.line([P(*outj['beads'][i][:2]), P(*outj['beads'][j][:2])], fill=(255, 255, 255))
for x, y, z, r, c in outj['clusters']: a, b = P(x, y); rr = r / 2 * N; d.ellipse([a - rr, b - rr, a + rr, b + rr], outline=(0, 255, 0), width=2)
for x, y, z in outj['erdots']: a, b = P(x, y); d.rectangle([a - 2, b - 2, a + 2, b + 2], outline=(255, 0, 0))
dbg.save('/tmp/points_check.png')
