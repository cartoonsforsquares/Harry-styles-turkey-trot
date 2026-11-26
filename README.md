# Harry Styles Turkey Trot

Harry is out on a desert run and the turkeys are attacking. A Thanksgiving phone game, played with the phone upright.

- **Big JUMP and PUNCH buttons along the bottom.** Tapping anywhere on the left or right half works too, and both thumbs can press at once.
The turkeys are plates of roast turkey, and more kinds join in the further Harry runs:
- **Runners** hop straight at him: punch them or jump them. Later they come in **packs** of two or three.
- **Flyers** sail in at head height: punch them.
- **Bouncers** bound at him in big spinning hops: punch one when it's low, or run under it at the top of a bounce.
- **Divers** come in high, then swoop at his head: punch them.
- **Sneaky plates** charge from behind (a red "!" warns you): jump them.
- **Sky-drops** fall out of the sky in front of him. A red ring on the road shows where; they land with a THUD and charge.
- **Big Tom** is too full to punch: jump him.
- A turkey that gets you costs a drumstick. Three drumsticks. The road speeds up the further you run. Best distance is saved on your device.
- Keyboard: Space / Up / Z jump, X / Right punch.

## Art

- `Exports/` (not uploaded): the original 5000x5000 cut-outs. Harry has six run frames (Stretch, Mid, End for each leg), two punch frames and a jump. `R_Leg_Mid-1.png` is an old leftover and isn't used.
- `assets/`: trimmed WebP copies the game loads, plus `manifest.json` (where his feet and body sit in the frames, and how much to lift the frames whose back foot hangs below the road).
- `tools/make_assets.py` rebuilds `assets/` from `Exports/`. All of Harry's frames are cropped with the same box, so they stay lined up.
- The desert is a paper collage, built by `tools/make_background.py` from the photos in `Photos/`:
  - Whole mountains (two buttes, a spire and a peak from `Mountains_Buttes.jpg` and `Mountains_Peak.jpg`) are cut out on white paper with a drop shadow. Their sides are cut like hillsides, never on a straight photo edge, so they can scroll past freely. Each one also gets a flipped copy.
  - A blue mountain range (`Mountains_Boulders.jpg`) runs along the very back and repeats with no join.
  - The sky and sand come from `Landscape.jpg.webp`, and the road from `Road_Texture.avif`. Both have torn paper edges.
  - The range scrolls slowest, then the mountains, then the sand, with the road at full speed. To change the order or spacing of the mountains, edit `FAR` in `sketch.js`.
- The turkeys are still drawn with shapes until their cut-outs are in.

## Drafts

`drafts/turkeys-drawn.html` is the game with the old drawn turkeys (no packs, bouncers, divers or sky-drops). `window.TURKEY_STYLE = 'drawn'` switches it.

`draft-harry.html` (for videos) shows just Harry running, centred on a plain paper background, with no road, plates or UI. Tap the left half to jump and the right half to punch (or Space / X). Its code is in `drafts/harry-only.js`.
