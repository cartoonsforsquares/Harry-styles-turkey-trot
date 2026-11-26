"""Cut the desert photo and road texture into paper cut-out layers for the game background.

Run from the Harry Styles_Turkey Trot folder:  /usr/bin/python3 tools/make_background.py

Everything is made at 2x game pixels (the game frame is 390 wide), so it stays sharp on phones.
  bg-sky.webp            the photo's sky, stretched to fill the top of the screen
  bg-<piece>.webp        mountains cut out of the photo with a white paper border and a drop shadow
  bg-sand.webp           a strip of desert floor with a torn paper top edge; tiles left to right
  bg-road.webp           the asphalt texture with a torn paper top edge; tiles left to right
"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
import random, math

SRC = 'Photos/Landscape.jpg.webp'
ROAD = 'Photos/Road_Texture.avif'
OUT = 'assets'
X2 = 2                       # export at 2x game pixels
INK = (43, 29, 20)
PAPER = (255, 250, 238)
random.seed(7)

photo = Image.open(SRC).convert('RGB')

def save(im, name):
    im.save(f'{OUT}/{name}.webp', 'WEBP', quality=86, method=6)
    print(name, im.size)

def sky_mask(im):
    """255 where the photo is rock or sand, 0 where it's blue sky (blue clearly above red)."""
    r, g, b = im.split()
    d = ImageChops.subtract(b, r)                      # b - r, floored at 0
    return d.point(lambda v: 0 if v > 28 else 255).filter(ImageFilter.MedianFilter(5))

def wobble(mask, amount):
    """Roughen a mask's edge a little so it looks cut by hand with scissors."""
    w, h = mask.size
    noise = Image.effect_noise((max(1, w // 6), max(1, h // 6)), 60).resize((w, h), Image.BICUBIC)
    m = mask.filter(ImageFilter.GaussianBlur(amount))
    return ImageChops.add(m, ImageChops.subtract(noise, Image.new('L', (w, h), 128)), 1, 0).point(lambda v: 255 if v > 127 else 0)

def paper(piece, alpha, border, shadow=(5, 6), blur=4, pad=None, trim=True):
    """Put a cut-out on white paper: border px of white around its edge, plus a soft brown drop shadow."""
    pad = pad or border + max(shadow) + blur * 3
    w, h = piece.size
    W, H = w + pad * 2, h + pad * 2
    a = Image.new('L', (W, H), 0); a.paste(alpha, (pad, pad))
    # rough up the rim, but only right next to the edge so no stray paper bits appear elsewhere
    rim = ImageChops.multiply(wobble(a.filter(ImageFilter.MaxFilter(border * 2 + 1)), 1.2), a.filter(ImageFilter.MaxFilter(border * 2 + 5)))
    sh = Image.new('L', (W, H), 0); sh.paste(rim, shadow)
    sh = sh.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: v * 0.4)
    out = Image.new('RGBA', (W, H), INK + (0,)); out.putalpha(sh)
    out.alpha_composite(Image.merge('RGBA', (*Image.new('RGB', (W, H), PAPER).split(), rim)))
    p = Image.new('RGBA', (W, H), (0, 0, 0, 0)); p.paste(piece.convert('RGBA'), (pad, pad)); p.putalpha(a)
    out.alpha_composite(p)
    return out.crop(out.getbbox()) if trim else out

def tile2(im):
    """Put an image next to its mirror image so it repeats with no seam."""
    out = Image.new(im.mode, (im.width * 2, im.height)); out.paste(im, (0, 0)); out.paste(ImageOps.mirror(im), (im.width, 0))
    return out

# ---- sky: the clean blue band above the rocks, stretched to the game's sky ----
save(photo.crop((300, 0, 800, 370)).resize((390 * X2, 450 * X2), Image.BICUBIC), 'bg-sky')

# ---- mountains: whole peaks and buttes cut out along their outlines ----
# The background scrolls, so no piece may end in a straight photo-frame edge. Each piece is a
# rough hand-drawn polygon: its sides are cut on a slope like a hillside running down to the
# ground, and only the flat bottom is straight (it sits behind the sand, out of sight).
# Inside the polygon, sky is cut away if it's open to the top of the photo (keep(r, g, b) is False for sky).
PIECES = [
    # (name, photo, polygon, keep, scale = game px per photo px)
    ('butte-left',  'Mountains_Buttes.jpg',
     [(90, 260), (279, 260), (279, 560), (300, 640), (0, 640), (0, 600)],
     lambda r, g, b: r - b > 5, 0.5),
    ('spire',       'Mountains_Buttes.jpg',
     [(950, 575), (1045, 575), (1135, 703), (1175, 750), (825, 750), (880, 700)],
     lambda r, g, b: r - b > 5, 0.5),
    ('butte-right', 'Mountains_Buttes.jpg',
     [(1470, 495), (1652, 495), (1650, 690), (1700, 750), (1360, 750), (1475, 680)],
     lambda r, g, b: r - b > 5, 0.5),
    ('peak',        'Mountains_Peak.jpg',
     [(300, 600), (900, 480), (1300, 270), (1600, 270), (1800, 560), (2000, 960), (100, 960)],
     lambda r, g, b: r - b > -55, 0.23),
]

def cut(photo, poly, keep):
    """Mask of the polygon minus the sky that's open to the top of the photo."""
    m = Image.new('L', photo.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255)
    box = m.getbbox()
    sub = photo.crop(box); sp = sub.load()
    sky = Image.new('L', sub.size, 255); kp = sky.load()
    for y in range(sub.height):
        for x in range(sub.width):
            if not keep(*sp[x, y]): kp[x, y] = 0
    sky = sky.filter(ImageFilter.MedianFilter(5))
    # only sky that's open to the top counts: shadows inside the rock that look blue stay rock
    for x in range(0, sky.width, 2):
        if sky.getpixel((x, 0)) == 0: ImageDraw.floodfill(sky, (x, 0), 100)
    sky = sky.point(lambda v: 0 if v == 100 else 255)
    return photo.crop(box), ImageChops.multiply(m.crop(box), sky)

photos = {}
for name, src, poly, keep, s in PIECES:
    ph = photos.setdefault(src, Image.open(f'Photos/{src}').convert('RGB'))
    piece, alpha = cut(ph, poly, keep)
    size = (round(piece.width * s * X2), round(piece.height * s * X2))
    piece, alpha = piece.resize(size, Image.LANCZOS), alpha.resize(size, Image.LANCZOS)
    alpha = alpha.filter(ImageFilter.MinFilter(3))     # trim the fringe left on the edges
    save(paper(piece, alpha, 4 * X2), f'bg-{name}')
    save(paper(ImageOps.mirror(piece), ImageOps.mirror(alpha), 4 * X2), f'bg-{name}2')

# ---- far range: the blue mountains from the boulders photo, as a strip that repeats with no ends ----
ph = Image.open('Photos/Mountains_Boulders.jpg').convert('RGB')
band = ph.crop((0, 360, 1500, 604))
bp = band.load()
m = Image.new('L', band.size, 255); mp = m.load()
for y in range(band.height):
    for x in range(band.width):
        r, g, b = bp[x, y]
        if not ((b - r > 40 and g < 175) or r > b + 15): mp[x, y] = 0     # cloud: pale, not blue or red
m = m.filter(ImageFilter.MedianFilter(5))
for x in range(0, m.width, 2):
    if m.getpixel((x, 0)) == 0: ImageDraw.floodfill(m, (x, 0), 100)
m = m.point(lambda v: 0 if v == 100 else 255)
FAR_S = 0.5
size = (round(band.width * FAR_S * X2), round(band.height * FAR_S * X2))
band, m = band.resize(size, Image.LANCZOS), m.resize(size, Image.LANCZOS)
pad = 12 * X2
# made three tiles wide and cut from the middle, so the ends have no paper edge and it repeats with no join
t = tile2(band); tm = tile2(m); W = t.width
t3 = Image.new('RGB', (W * 3, t.height)); m3 = Image.new('L', (W * 3, t.height))
for i in range(3): t3.paste(t, (W * i, 0)); m3.paste(tm, (W * i, 0))
rng = paper(t3, m3, 3 * X2, shadow=(0, 4), blur=3, pad=pad, trim=False)
rng = rng.crop((pad + W, 0, pad + 2 * W, rng.height))
rng = rng.crop((0, rng.getbbox()[1], W, rng.height))
save(rng, 'bg-range')

def torn_top(w, h, depth, period):
    """A mask that is solid except for a ragged, torn top edge. Loops seamlessly left to right."""
    pts, y = [], 0.0
    steps = w // 6
    for i in range(steps + 1):
        y += random.uniform(-1, 1) * depth * 0.35
        y = max(-depth, min(depth, y))
        pts.append(y)
    drift = pts[-1] - pts[0]
    pts = [p - drift * i / steps for i, p in enumerate(pts)]          # end where it started, so it tiles
    top = [(i * w / steps, depth + p + depth * 0.4 * math.sin(i / steps * math.tau * period)) for i, p in enumerate(pts)]
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(top + [(w, h), (0, h)], fill=255)
    return m

def strip(tex, h, rim, depth, period):
    """A tiling strip: texture under a torn top edge with a white paper rim and a little shadow above."""
    w = tex.width
    m = torn_top(w, h, depth, period)
    rim_m = m.filter(ImageFilter.MaxFilter(rim * 2 + 1))
    out = Image.new('RGBA', (w, h + 0), (0, 0, 0, 0))
    sh = ImageChops.offset(rim_m, 0, -3 * X2).filter(ImageFilter.GaussianBlur(3 * X2)).point(lambda v: v * 0.35)
    shadow = Image.new('RGBA', (w, h), INK + (0,)); shadow.putalpha(sh)
    out.alpha_composite(shadow)
    out.alpha_composite(Image.merge('RGBA', (*Image.new('RGB', (w, h), PAPER).split(), rim_m)))
    t = tex.convert('RGBA'); t.putalpha(m)
    out.alpha_composite(t)
    return out

# ---- sand: the scrubby desert floor across the bottom of the photo ----
SAND_H = 150 * X2
sand = photo.crop((0, 508, 1100, 688))
sand = sand.resize((round(sand.width * SAND_H / sand.height), SAND_H), Image.LANCZOS)
save(strip(tile2(sand), SAND_H, 3 * X2, 7 * X2, 3), 'bg-sand')

# ---- road: the asphalt texture, a touch lighter and warmer so it sits in the desert ----
ROAD_H = 116 * X2
road = Image.open(ROAD).convert('RGB').resize((260 * X2, round(260 * X2 * 800 / 1200)), Image.LANCZOS)
road = Image.blend(road, Image.new('RGB', road.size, (150, 128, 110)), 0.18)
road = road.crop((0, 0, road.width, ROAD_H)) if road.height >= ROAD_H else road.resize((road.width, ROAD_H))
save(strip(tile2(road), ROAD_H, 3 * X2, 4 * X2, 2), 'bg-road')

# ---- the plate of roast turkey (draft enemy): already cut out, so just add the paper rim ----
pl = Image.open('Photos/Plate_Turkey.webp').convert('RGBA')
pa = pl.getchannel('A').point(lambda v: 255 if v > 100 else 0)
pl = pl.crop(pa.getbbox()); pa = pa.crop(pa.getbbox())
PLATE_W = 200                                           # game px at its biggest (Big Tom); smaller ones scale down
size = (PLATE_W * X2, round(pl.height * PLATE_W * X2 / pl.width))
save(paper(pl.convert('RGB').resize(size, Image.LANCZOS), pa.resize(size, Image.LANCZOS), 4 * X2, shadow=(0, 0), blur=1), 'bg-plate')
