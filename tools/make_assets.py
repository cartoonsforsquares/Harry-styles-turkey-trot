"""Turn the Exports/ art into trimmed WebPs + a manifest for the game.

Run from the Harry Styles_Turkey Trot folder:  /usr/bin/python3 tools/make_assets.py

Harry's frames all share one 5000x5000 canvas, so they are cropped with the same box
(they stay lined up, keeping the bob that's drawn into the Mid frames). The manifest
records where his feet touch the ground and his body's centre, in exported pixels.
"""
from PIL import Image
import json, os

EX = 'Exports'
OUT = 'assets'
S = 0.13                 # export scale
os.makedirs(OUT, exist_ok=True)

# game name -> export file. The run is Stretch -> Mid -> End on the left leg, then the same on the right.
HARRY = {
    'run-1': 'L_Leg_Stretch.png',
    'run-2': 'L_Leg_Mid.png',
    'run-3': 'L_Leg_End.png',
    'run-4': 'R_Leg_Stretch.png',
    'run-5': 'R_Leg_Mid.png',
    'run-6': 'R_Leg_End.png',
    'punch-L': 'L_Hand_Punch.png',
    'punch-R': 'R_Hand_Punch.png',
    'jump': 'Jump.png',
}
GROUND_Y = 4453          # where the Stretch frames' planted foot touches down
BODY_X = 2300            # roughly the middle of his torso

imgs = {k: Image.open(f'{EX}/{v}').convert('RGBA') for k, v in HARRY.items()}
box = [min(i.getchannel('A').getbbox()[n] for i in imgs.values()) if n < 2 else
       max(i.getchannel('A').getbbox()[n] for i in imgs.values()) for n in range(4)]
box = (box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4)
w, h = round((box[2] - box[0]) * S), round((box[3] - box[1]) * S)

for k, im in imgs.items():
    out = im.crop(box).resize((w, h), Image.LANCZOS)
    out.save(f'{OUT}/harry-{k}.webp', 'WEBP', quality=88, method=6)
    print(k, out.size)

# frames whose lowest foot hangs below the ground line (End, Jump) get lifted back up to it
lift = {k: round(max(0, im.getchannel('A').getbbox()[3] - GROUND_Y) * S, 1) for k, im in imgs.items()}
# The frames drift forward through each stride and snap back on Stretch, which looks jittery.
# Measure each frame's upper body (above the waist) and record how far it sits from Stretch's,
# so the game can line every frame up on his torso. The up-and-down bob is left as drawn.
def body_x(im):
    a = im.getchannel('A').resize((500, 500)); px = a.load(); sx = n = 0
    for y in range(0, 230):
        for x in range(500):
            if px[x, y] > 128: sx += x; n += 1
    return sx / n * 10
base = body_x(imgs['run-1'])
shift = {k: (round((body_x(im) - base) * S, 1) if k.startswith('run') else 0) for k, im in imgs.items()}

man = {'harry': {
    'frames': list(HARRY),
    'w': w, 'h': h,
    'footY': round((GROUND_Y - box[1]) * S, 1),
    'bodyX': round((BODY_X - box[0]) * S, 1),
    'lift': lift,
    'shiftX': shift,
}}
json.dump(man, open(f'{OUT}/manifest.json', 'w'), indent=2)
print(man)
