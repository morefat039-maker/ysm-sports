import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1350
SS = 2
w, h = W * SS, H * SS
HOR = 0.585  # pitch horizon (fraction of height)
rng = np.random.default_rng(7)

yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
fy = yy / h
fx = xx / w

# ---------------------------------------------------------------- sky
def lerp_stops(stops, t):
    out = np.zeros(t.shape + (3,), np.float32)
    for i in range(len(stops) - 1):
        y0, c0 = stops[i]
        y1, c1 = stops[i + 1]
        m = (t >= y0) & (t <= y1)
        f = np.clip((t - y0) / max(y1 - y0, 1e-6), 0, 1)
        for k in range(3):
            out[..., k] = np.where(m, c0[k] + (c1[k] - c0[k]) * f, out[..., k])
    return out

sky = lerp_stops([(0.00, (21, 31, 47)), (0.10, (26, 37, 52)), (0.22, (34, 48, 66)),
                  (0.30, (27, 41, 58)), (0.40, (22, 34, 50)), (0.52, (18, 28, 42)),
                  (0.60, (16, 25, 38)), (1.00, (12, 20, 30))], fy)
img = sky

# ---------------------------------------------------------------- crowd band
crowd_top, crowd_bot = 0.285, 0.525
band = np.clip((fy - crowd_top) / (crowd_bot - crowd_top), 0, 1)
dens = np.clip(np.sin(np.clip(band, 0, 1) * np.pi * 0.92) ** 0.5, 0, 1) * (band > 0) * (band < 1)
img = img * (1 - 0.30 * dens[..., None]) + np.array([20, 32, 47], np.float32) * 0.30 * dens[..., None]

ov = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
# tier edges
for yy0, al in [(0.285, 70), (0.315, 40), (0.505, 55), (0.525, 80)]:
    d.rectangle([0, int(yy0 * h) - 3, w, int(yy0 * h) + 3], fill=(9, 16, 26, al))
# aisles
for i in range(9):
    ax = int(w * (0.03 + i * 0.118 + rng.uniform(-0.02, 0.02)))
    d.polygon([(ax, int(0.29 * h)), (ax + int(w * 0.012), int(0.29 * h)),
               (ax + int(w * 0.03), int(0.525 * h)), (ax - int(w * 0.005), int(0.525 * h))],
              fill=(8, 14, 22, 110))
# crowd speckles (phone lights)
n = 24000
cy = rng.uniform(crowd_top, crowd_bot, n)
cxp = rng.uniform(0, 1, n)
keep = rng.uniform(0, 1, n) < np.clip(np.sin(np.clip((cy - crowd_top) / (crowd_bot - crowd_top), 0, 1) * np.pi) ** 0.4, 0, 1)
for x_, y_ in zip(cxp[keep], cy[keep]):
    a = int(rng.uniform(26, 115))
    s = rng.choice([1, 1, 1, 1, 2])
    cs = [(215, 230, 245), (240, 246, 255), (170, 200, 230), (255, 255, 255)]
    c = cs[int(rng.integers(0, 4))]
    px, py = int(x_ * w), int(y_ * h)
    d.rectangle([px, py, px + s, py + s], fill=(c[0], c[1], c[2], a))
# small phone flashes
for i in range(260):
    x_ = rng.uniform(0, 1)
    y_ = rng.uniform(crowd_top + 0.01, crowd_bot - 0.005)
    r = rng.uniform(1.2, 2.4) * SS
    px, py = x_ * w, y_ * h
    d.ellipse([px - r, py - r, px + r, py + r], fill=(245, 250, 255, int(rng.uniform(50, 130))))
ov = ov.filter(ImageFilter.GaussianBlur(0.6 * SS))
img = np.asarray(Image.alpha_composite(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA'), ov).convert('RGB'), np.float32)

# ---------------------------------------------------------------- pitch
hor = int(HOR * h)
pv = np.clip((fy - HOR) / (1 - HOR), 0, 1)
grass = lerp_stops([(0.00, (62, 78, 90)), (0.08, (70, 88, 100)), (0.18, (80, 98, 106)),
                    (0.28, (88, 108, 112)), (0.37, (76, 98, 86)), (0.47, (60, 82, 68)),
                    (0.57, (44, 66, 56)), (0.66, (26, 44, 36)), (0.81, (12, 24, 26)),
                    (1.00, (13, 24, 30))], pv)
# mow stripes in perspective
dep = 1.0 / (pv * 0.85 + 0.05)
stripe = np.sin(dep * 2.6) * 0.5 + 0.5
grass = grass * (0.84 + 0.40 * stripe[..., None])
# light spill from the stands
haze = np.exp(-((fy - 0.700) / 0.075) ** 2) * 0.05
grass = grass + np.array([126, 150, 186], np.float32) * haze[..., None]
gmean = grass.mean(axis=2, keepdims=True)
grass = (grass * 0.66 + gmean * 0.34)
# grass grain
grain = (rng.normal(0, 1, (h, w)).astype(np.float32))
grain = np.asarray(Image.fromarray(((grain * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7 * SS)), np.float32) / 255.0 - 0.5
grass = grass + grain[..., None] * 16 * np.clip(1 - pv * 0.7, 0, 1)[..., None]
mask_pitch = (fy >= HOR)[..., None]
img = np.where(mask_pitch, grass, img)
spk = rng.random((h, w))
blade = (spk > 0.9975) & (fy >= HOR)
img[blade] = np.clip(img[blade] + np.array([34, 42, 34], np.float32), 0, 255)
blade2 = (spk < 0.004) & (fy >= HOR)
img[blade2] = img[blade2] * 0.72

pim = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA')

# ---------------------------------------------------------------- real crowd photo replaces the drawn stands
PH = Image.open('/tmp/cand/px39757690.jpg').convert('RGB')
tw, th = w, int(HOR * h)
sc = max(tw / PH.width, th / PH.height)
PW, PHh = int(PH.width * sc + 0.5), int(PH.height * sc + 0.5)
ph = PH.resize((PW, PHh), Image.LANCZOS)
left = (PW - tw) // 2
top = int((PHh - th) * 0.55)
ph = ph.crop((left, top, left + tw, top + th))
phn = np.asarray(ph, np.float32)
feather = np.clip((np.arange(th) / (0.06 * h)), 0, 1)[:, None, None]
feather = np.clip(feather * 1.0, 0, 1) ** 0.6
reg = np.asarray(pim.convert('RGB'), np.float32)[:th]
img[:th] = reg * (1 - feather) + phn * feather
# cool the photo slightly so it sits with the plate
# darken toward the bottom of the crowd band and cool it to the poster palette
grad = np.linspace(0.50, 0.22, th)[:, None, None].astype(np.float32)
img[:th] = np.clip(img[:th] * grad * np.array([0.88, 0.96, 1.10], np.float32), 0, 255)
# soft dark haze right at the seam so the pitch edge does not read as a cut
seam = np.exp(-((np.arange(th) / th - 1.0) / 0.055) ** 2)[:, None, None].astype(np.float32)
img[:th] = img[:th] * (1 - seam * 0.55)
pim = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA')

# hoarding / front wall just above the pitch
ov = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
for i in range(int(0.520 * h), int(HOR * h) + 2, 2):
    t = (i - 0.520 * h) / max((HOR - 0.520) * h, 1)
    al = int(85 + 85 * t)
    d.rectangle([0, i, w, i + 2], fill=(11, 19, 28, al))
d.rectangle([0, int(0.520 * h), w, int(0.524 * h)], fill=(44, 62, 84, 70))
ov = ov.filter(ImageFilter.GaussianBlur(3.0 * SS))
pim = Image.alpha_composite(pim, ov)

# ---------------------------------------------------------------- floodlights + truss
ov = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
def bank(cx, cy, cols, rows, cw, chh, alpha, glow_r, rays=True):
    # glow
    for rr in range(int(glow_r), 0, -max(1, int(glow_r / 26))):
        a = int(alpha * 0.035 * (1 - rr / glow_r) ** 2 * 26)
        d.ellipse([cx - rr, cy - rr * 0.85, cx + rr, cy + rr * 0.85], fill=(150, 190, 235, max(a, 0)))
    if rays:
        for k in range(7):
            ang = rng.uniform(-0.55, 0.55) + (0 if k % 2 else np.pi / 2)
            ln = glow_r * rng.uniform(0.9, 1.7)
            d.line([cx, cy, cx + np.cos(ang) * ln, cy + np.sin(ang) * ln], fill=(214, 232, 252, int(alpha * 0.10)), width=int(1.4 * SS))
    for r in range(rows):
        for c in range(cols):
            px = cx - cols * cw / 2 + c * cw + cw * 0.12
            py = cy - rows * chh / 2 + r * chh + chh * 0.12
            d.rounded_rectangle([px, py, px + cw * 0.76, py + chh * 0.7], radius=2 * SS, fill=(246, 250, 255, alpha))
            d.rounded_rectangle([px, py, px + cw * 0.76, py + chh * 0.7], radius=2 * SS, outline=(190, 214, 240, int(alpha * 0.5)), width=int(1 * SS))
bank(0.052 * w, 0.150 * h, 4, 3, 16 * SS, 13 * SS, 235, 0.115 * h)
bank(0.948 * w, 0.140 * h, 4, 3, 16 * SS, 13 * SS, 235, 0.115 * h)
bank(0.300 * w, 0.300 * h, 3, 2, 11 * SS, 9 * SS, 165, 0.045 * h, rays=False)
bank(0.700 * w, 0.296 * h, 3, 2, 11 * SS, 9 * SS, 165, 0.045 * h, rays=False)
# truss arch
for k in range(3):
    off = (k - 1) * 9 * SS
    pts = []
    for i in range(61):
        t = i / 60.0
        px = t * w
        py = (0.352 - 0.070 * np.sin(t * np.pi) ** 0.9) * h + off
        pts.append((px, py))
    d.line(pts, fill=(96, 118, 142, 120), width=int(2.2 * SS))
for i in range(46):
    t = i / 45.0
    px = t * w
    py = (0.352 - 0.070 * np.sin(t * np.pi) ** 0.9) * h
    d.line([px, py - 9 * SS, px + 0.011 * w, py + 9 * SS], fill=(84, 104, 128, 45), width=int(1.1 * SS))
    if i % 3 == 0:
        d.ellipse([px - 3 * SS, py - 3 * SS, px + 3 * SS, py + 3 * SS], fill=(225, 238, 255, 150))
ov = ov.filter(ImageFilter.GaussianBlur(0.8 * SS))
pim = Image.alpha_composite(pim, ov)

# ---------------------------------------------------------------- goal line + faint net
ov = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
gly = int((HOR + 0.494 * (1 - HOR)) * h)
for k, al in [(5, 26), (3, 60), (2, 120)]:
    d.line([0, gly, w, gly], fill=(226, 236, 244, al), width=int(k * SS))
# faint goal frame + net behind MATCHDAY
gx0, gx1 = 0.245 * w, 0.755 * w
gtop, gbot = int(0.600 * h), int(0.742 * h)
d.line([gx0, gtop, gx1, gtop], fill=(214, 228, 240, 16), width=int(2 * SS))
d.line([gx0, gtop, gx0, gbot], fill=(214, 228, 240, 14), width=int(2 * SS))
d.line([gx1, gtop, gx1, gbot], fill=(214, 228, 240, 14), width=int(2 * SS))
for i in range(1, 26):
    gxp = gx0 + (gx1 - gx0) * i / 26
    d.line([gxp, gtop, gxp, gbot], fill=(206, 222, 238, 7), width=int(1 * SS))
for j in range(1, 9):
    gyp = gtop + (gbot - gtop) * j / 9
    d.line([gx0, gyp, gx1, gyp], fill=(206, 222, 238, 7), width=int(1 * SS))
ov = ov.filter(ImageFilter.GaussianBlur(1.6 * SS))
pim = Image.alpha_composite(pim, ov)

# ---------------------------------------------------------------- smoke (fbm plumes)
def noise2d(scale):
    gh, gw = int(h / scale) + 3, int(w / scale) + 3
    g = rng.random((gh, gw)).astype(np.float32)
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255.0

fbm = np.zeros((h, w), np.float32)
tot = 0.0
for scale, wt in [(150, 1.0), (75, 0.55), (38, 0.30), (19, 0.16), (10, 0.09)]:
    fbm += noise2d(scale * SS) * wt
    tot += wt
fbm /= tot

def env_of(lobes):
    e = np.zeros((h, w), np.float32)
    for (cx, cy, rx, ry) in lobes:
        e = np.maximum(e, np.exp(-(((fx - cx) / rx) ** 2 + ((fy - cy) / ry) ** 2)))
    return e

def plume(spine):
    m = np.zeros((h, w), np.float32)
    for (cx, cy, r) in spine:
        m = np.maximum(m, np.exp(-(((fx - cx) ** 2 + ((fy - cy) * 1.06) ** 2) / (r ** 2)) * 1.35))
    return m

left_spine = [(0.020, 0.640, 0.050), (0.030, 0.596, 0.066), (0.044, 0.548, 0.076),
              (0.060, 0.500, 0.082), (0.078, 0.452, 0.086), (0.100, 0.408, 0.084),
              (0.130, 0.372, 0.076), (0.168, 0.344, 0.062), (0.206, 0.322, 0.046),
              (0.240, 0.296, 0.032), (0.145, 0.582, 0.058), (0.196, 0.606, 0.046)]
right_spine = [(1 - x, y - 0.012, r) for (x, y, r) in left_spine]
env = np.clip(plume(left_spine) + plume(right_spine), 0, 1)
band_env = np.exp(-((fy - 0.520) / 0.050) ** 2) * np.clip(1.0 - np.abs(fx - 0.5) / 0.60, 0, 1) ** 0.8
env = np.clip(env + band_env * 0.08, 0, 1)
# faint high wisp at the extreme edges
env = np.clip(env + 0.45 * np.exp(-((fx - 0.040) / 0.055) ** 2 - ((fy - 0.235) / 0.085) ** 2)
              + 0.45 * np.exp(-((fx - 0.960) / 0.055) ** 2 - ((fy - 0.225) / 0.085) ** 2), 0, 1)

billow = np.zeros((h, w), np.float32)
tw = 0.0
for scale, wt in [(120, 0.62), (60, 0.50), (30, 0.46), (15, 0.36), (8, 0.26), (4, 0.14)]:
    nn = noise2d(scale * SS)
    billow += np.abs(2.0 * nn - 1.0) * wt
    tw += wt
billow /= tw
billow = np.asarray(Image.fromarray((billow * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6 * SS)), np.float32) / 255.0

env_s = np.asarray(Image.fromarray((env * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10 * SS)), np.float32) / 255.0
vweight = np.exp(-((fy - 0.455) / 0.150) ** 2) * 0.60 + 0.40
_b = np.clip((billow - 0.30) * 3.0, 0, 1) ** 1.05
sma = np.clip(_b * (env_s ** 0.60) * vweight * 1.85, 0, 1) ** 0.62
sma = np.clip(sma, 0, 1)
sma = np.asarray(Image.fromarray((sma * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5 * SS)), np.float32) / 255.0

coreL = np.exp(-(((fx - 0.046) ** 2 + (fy - 0.622) ** 2) / (0.016 ** 2))) + 0.30 * np.exp(-(((fx - 0.046) ** 2 + (fy - 0.622) ** 2) / (0.060 ** 2)))
coreR = np.exp(-(((fx - 0.954) ** 2 + (fy - 0.610) ** 2) / (0.016 ** 2))) + 0.30 * np.exp(-(((fx - 0.954) ** 2 + (fy - 0.610) ** 2) / (0.060 ** 2)))
core = np.clip(coreL + coreR, 0, 1)
sma = np.clip(sma * (1.0 + 0.35 * core), 0, 1)

# saturated blue flare glow at the plume base
bglow = np.clip(np.exp(-(((fx - 0.050) ** 2 + (fy - 0.640) ** 2) / (0.085 ** 2)))
                + np.exp(-(((fx - 0.950) ** 2 + (fy - 0.628) ** 2) / (0.085 ** 2))), 0, 1)
bglow = np.asarray(Image.fromarray((bglow * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(8 * SS)), np.float32) / 255.0

sma_full = sma
tint = np.clip(sma * 1.9, 0, 1)[..., None]
blue = np.clip((fy - 0.400) / 0.140, 0, 1) ** 0.85
colw = np.array([252, 253, 255], np.float32)
colb = np.array([92, 150, 205], np.float32)
colmix = colw[None, None, :] * (1 - blue[..., None] * 0.80) + colb[None, None, :] * (blue[..., None] * 0.80)
col = np.array([168, 202, 236], np.float32) * (1 - tint) + colmix * tint
glow = np.clip(core * 0.72, 0, 1)

# ---------------------------------------------------------------- grade
a = np.asarray(pim.convert('RGB'), np.float32) / 255.0
a[..., 0] *= 0.975
a[..., 2] *= 1.035
a = np.clip((a - 0.46) * 1.22 + 0.455, 0, 1)
dx = (fx - 0.5) / 0.82
dy = (fy - 0.46) / 0.86
v = np.clip(1 - 0.24 * np.clip(np.sqrt(dx * dx + dy * dy) - 0.46, 0, 3) ** 1.05, 0, 1)
a *= v[..., None]
bot = np.clip((fy - 0.84) / 0.16, 0, 1) * 0.07
a *= (1 - bot)[..., None]

# ---------------- lift the pitch band back up after the contrast grade
pmask = np.clip((fy - HOR + 0.01) / 0.03, 0, 1)[..., None]
deep = np.clip((fy - 0.615) / 0.06, 0, 1)[..., None]
a = np.clip(a * (1 + pmask * 0.45) + deep * np.array([0.050, 0.080, 0.070], np.float32), 0, 1)

# ---------------- smoke composited on top of the grade so it stays bright
a = a + np.array([0.09, 0.30, 0.52], np.float32) * (bglow * 0.42)[..., None]
sa = (sma * 1.0)[..., None]
a = a * (1 - sa) + (col / 255.0) * sa
g3 = (glow * 0.62)[..., None]
a = a * (1 - g3) + np.array([0.965, 0.980, 1.0], np.float32) * g3
a = np.clip(a + np.array([0.008, 0.022, 0.035], np.float32) * np.clip((fy - 0.86) / 0.14, 0, 1)[..., None], 0, 1)
out = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
sm_small = np.asarray(Image.fromarray((sma_full * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), np.float32) / 255.0

# ---------------------------------------------------------------- confetti (sharp, final res)
ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
placed = 0
while placed < 700:
    px = rng.uniform(0, 1) * W
    py = rng.uniform(0, 1) * H
    dens = 0.10 + 0.90 * min(sm_small[int(min(py, H - 1)), int(min(px, W - 1))] * 2.6, 1)
    if py < 0.16 * H:
        dens *= 0.25
    dens *= 1.0 if py < 0.56 * H else max(0.05, 1.0 - (py - 0.56 * H) / (0.22 * H))
    if rng.uniform(0, 1) > dens:
        continue
    placed += 1
    bwid = rng.uniform(3.0, 6.5)
    bhei = bwid * rng.uniform(0.40, 0.70)
    ang = rng.uniform(0, 180)
    al = int(rng.uniform(165, 250) * (1.0 - 0.35 * (py / H)))
    tile = Image.new('RGBA', (int(bwid * 2) + 6, int(bwid * 2) + 6), (0, 0, 0, 0))
    td = ImageDraw.Draw(tile)
    ox = bwid * 0.5 + 3
    oy = bwid * 0.5 + 3
    td.rectangle([ox, oy, ox + bwid, oy + bhei], fill=(255, 255, 255, al))
    tile = tile.rotate(ang, resample=Image.BICUBIC, expand=False)
    ov.alpha_composite(tile, (int(px - ox), int(py - oy)))
out = Image.alpha_composite(out.convert('RGBA'), ov).convert('RGB')
out.save('/tmp/bg/plate26.jpg', quality=94)
print('saved', out.size)
