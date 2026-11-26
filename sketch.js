//Harry Styles Turkey Trot: Harry is out on a desert run and the turkeys are attacking.
//Played upright on a phone. JUMP and PUNCH buttons along the bottom (or tap the left / right half).
//  - Runner turkeys charge from the front: punch them or jump them.
//  - Flying turkeys swoop at head height: punch them.
//  - Sneaky turkeys charge from BEHIND (watch for the "!" on the left): jump them.
//  - Big Tom is too big to punch: jump him.
//A turkey that gets you costs a drumstick. Three drumsticks.
//Harry and the desert are the user's cut-outs; the turkeys are still drawn with shapes.

// ---------- Settings ----------

//Everything is laid out on an upright phone-shaped frame, scaled to fit the window
const VW = 390, VH = 844;
const GROUND = 560;            //where feet touch the road
const ROAD_BOTTOM = 650;       //the button panel starts here
const HX = 95;                 //Harry's x on screen: near the left so turkeys have room to come at him
const GRAV = 2400, JUMP_V = -1000;
const HEARTS = 3;
const SLAP_MS = 200, SLAP_GAP = 240, HURT_MS = 1100;
const PUNCH_SHOW = 230;        //how long the punch frame stays up
const HARRY_SCALE = 0.38;      //exported frame px -> game px (Harry is ~210px tall with his turkey hat)
const RUN_FRAMES = 6;          //Stretch, Mid, End on the left leg, then the right
const RUN_FPS_START = 8, RUN_FPS_MAX = 11;  //run frames per second, from the slowest road to the fastest
const SPEED_START = 210, SPEED_MAX = 400, SPEED_PER_M = 0.3;  //road speed px/s, rising with distance
const PX_PER_M = 24;
const DISPLAY = 'KC Lard';     //big type: title, score, buttons, BONK!s (all caps)
const MONO = 'Geist Mono';     //small type: labels and sentences
const SMALL = 20;              //text smaller than this is set in Geist Mono

//The cut-out desert (made by tools/make_background.py at 2x). Rocks scroll slowly in the distance,
//the sand a bit faster, the road at full speed. gap = space after each rock piece (negative overlaps).
//Every piece is a whole mountain (no straight photo edges), so they can scroll past freely.
//A "2" on the end is the same piece flipped. y = where its flat bottom sits, tucked behind the sand.
const FAR = [{ img: 'peak', gap: -60 }, { img: 'butte-right', gap: 40 }, { img: 'spire2', gap: -20 },
             { img: 'butte-left', gap: 70 }, { img: 'peak2', gap: -80 }, { img: 'spire', gap: 30 },
             { img: 'butte-right2', gap: 50 }, { img: 'butte-left2', gap: 60 }];
const FAR_Y = 440;
const RANGE_PAR = 0.03, FAR_PAR = 0.08, SAND_PAR = 0.45;   //the blue range is furthest away, so slowest
const SAND_Y = 416, ROAD_Y = GROUND - 20;

//JUMP and PUNCH buttons in the bottom panel
const BTNS = [{ side: 'left', label: 'JUMP', x: 105 }, { side: 'right', label: 'PUNCH', x: 285 }];
const BTN_Y = 748, BTN_W = 158, BTN_H = 104;

const INK = '#2B1D14', CREAM = '#FFF4E0', ORANGE = '#F08A24', RED = '#D8432B';

//Which enemy to use. The game uses the plate of roast turkey photo; the old drawn turkeys are kept
//for the draft page, which sets window.TURKEY_STYLE = 'drawn' before loading this file.
const STYLE = window.TURKEY_STYLE === 'drawn' ? 'drawn' : 'plate';
const PLATE = STYLE === 'plate';
const PLATE_W = 96;            //a plate's width in game px at size 1 (runners are 1.15, Big Tom 1.8)
const PLATE_ASPECT = 0.61;     //height / width of the plate cut-out

const OUCH = ['IT\'S JUST A HAT!', 'MY SUNGLASSES!', 'NOT THE CORDUROY!', 'RUDE!', 'OW!', 'I\'M VEGETARIAN!', 'WHY ME?!', 'GOBBLE OFF!',
              ...(PLATE ? ['NOT THE GRAVY!', 'I SAID NO SECONDS!', 'WHO THREW THAT?!', 'I\'M FULL!'] : [])];
const BONK = PLATE ? ['BONK!', 'CARVED!', 'NO SECONDS!', 'POW!', 'LEFTOVERS!'] : ['BONK!', 'POW!', 'WHAP!', 'GOBBLE?!', 'BYE!'];

// ---------- State ----------

let man, HARRY = {}, BG = {};
let sc = 1, ox = 0, oy = 0;
let state = 'title';           //'title', 'play', 'over'
let harry, turkeys = [], bits = [], pops = [];
let speed = SPEED_START, dist = 0, worldX = 0, hearts = HEARTS, kos = 0;
let lastSpawn = 0, nextGap = 1400, overAt = 0, best = 0, newBest = false;
let shakeUntil = 0, pressedSide = null, pressedAt = 0;
const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;

function preload() {
  man = loadJSON('assets/manifest.json', m => { for (const f of m.harry.frames) HARRY[f] = loadImage(`assets/harry-${f}.webp`); });
  for (const n of ['sky', 'range', 'sand', 'road', ...['peak', 'spire', 'butte-left', 'butte-right'].flatMap(n => [n, n + '2'])]) BG[n] = loadImage(`assets/bg-${n}.webp`);
  if (PLATE) BG.plate = loadImage('assets/bg-plate.webp');
  //the fonts come from css/style.css; ask the browser to fetch them now
  if (document.fonts) { document.fonts.load(`40px "${DISPLAY}"`); document.fonts.load(`16px "${MONO}"`); document.fonts.load(`bold 16px "${MONO}"`); }
}

function setup() {
  const c = createCanvas(windowWidth, windowHeight);
  pixelDensity(min(2, displayDensity()));
  fit();
  //pointer events so two thumbs can press at once
  c.elt.addEventListener('pointerdown', onPointer, { passive: false });
  c.elt.addEventListener('contextmenu', e => e.preventDefault());
  try { best = +localStorage.getItem('turkeytrot-best') || 0; } catch (e) {}
  textFont(DISPLAY);
  reset();
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); fit(); }

function fit() {
  sc = min(width / VW, height / VH);
  ox = (width - VW * sc) / 2;
  oy = (height - VH * sc) / 2;
}

function reset() {
  harry = { y: 0, vy: 0, onGround: true, slapAt: -9999, hurtAt: -9999, frameT: 0, punchSide: 'L', slapped: new Set() };
  turkeys = []; bits = []; pops = [];
  speed = SPEED_START; dist = 0; hearts = HEARTS; kos = 0;
  lastSpawn = millis(); nextGap = 1400; newBest = false;
}

// ---------- Input ----------

function onPointer(e) {
  e.preventDefault();
  const vx = (e.clientX - ox) / sc;
  press(vx < VW / 2 ? 'left' : 'right');
}

function keyPressed() {
  if (key === ' ' || keyCode === UP_ARROW || key === 'w' || key === 'W' || key === 'z' || key === 'Z') press('left');
  else if (keyCode === RIGHT_ARROW || key === 'x' || key === 'X' || key === 'd' || key === 'D') press('right');
  else if (state !== 'play') press('left');
  return false;
}

function press(side) {
  pressedSide = side; pressedAt = millis();
  if (state === 'title') { reset(); state = 'play'; return; }
  if (state === 'over') { if (millis() - overAt > 700) { reset(); state = 'play'; } return; }
  if (side === 'left') jump(); else slap();
}

function jump() {
  if (!harry.onGround) return;
  harry.vy = JUMP_V; harry.onGround = false;
}

function slap() {
  if (millis() - harry.slapAt < SLAP_GAP) return;
  harry.slapAt = millis();
  //punch with the arm that matches his stride: left-leg frames throw the left punch
  harry.punchSide = floor(harry.frameT) % RUN_FRAMES < RUN_FRAMES / 2 ? 'L' : 'R';
  harry.slapped = new Set();
}

// ---------- Turkeys ----------

//The plate game throws more at Harry, and more kinds of attack, the further he runs:
//  runner  hops straight at him                 punch or jump
//  flyer   sails in at head height              punch
//  bouncer bounds at him in big spinning hops   punch it low, or run under it at the top of a bounce
//  diver   comes in high, then swoops at his head   punch
//  chaser  sneaks up from behind                jump
//  pack    two or three runners in a row        jump one, punch the next
//  faller  drops out of the sky in front of him (its shadow grows on the road), lands with a THUD and charges
//  big     Big Tom, too full to punch           jump
function spawnPlate() {
  const pool = ['runner', 'runner', 'runner'];
  if (dist > 30) pool.push('flyer', 'flyer');
  if (dist > 60) pool.push('bouncer', 'bouncer');
  if (dist > 90) pool.push('diver', 'diver');
  if (dist > 120) pool.push('chaser', 'chaser');
  if (dist > 150) pool.push('pack', 'pack');
  if (dist > 180) pool.push('faller', 'faller');
  if (dist > 220) pool.push('big');
  const type = random(pool);
  const make = (o) => { const t = Object.assign({ type, ph: random(TWO_PI), dead: false, hitHarry: false, rot: 0, vr: 0, vy: 0, y: GROUND, s: 1.15, hop: random(0.8, 1.4) }, o); turkeys.push(t); return t; };
  if (type === 'runner') make({ x: VW + 70, vx: -(speed + random(40, 170)) });
  if (type === 'flyer') make({ x: VW + 70, vx: -(speed + random(20, 90)), s: 1, fy: GROUND - random(130, 175) });
  if (type === 'bouncer') make({ x: VW + 80, vx: -(speed + random(30, 90)), y: GROUND - 120, vy: -200, bounce: random(560, 680) });
  if (type === 'diver') make({ x: VW + 70, vx: -(speed + random(30, 70)), s: 1, y: GROUND - 330, diveAt: HX + random(190, 250) });
  if (type === 'chaser') { const vx = random(260, 320); make({ vx, x: -80 - vx * 1.1 }); }
  if (type === 'pack') {
    const vx = -(speed + random(70, 120)), n = dist > 300 ? 3 : 2;
    for (let i = 0, x = VW + 70; i < n; i++, x += random(150, 190)) make({ type: 'runner', x, vx });
  }
  if (type === 'faller') make({ x: random(250, 330), vx: 0, y: -90, vy: 0, falling: true });
  if (type === 'big') make({ x: VW + 120, vx: -(speed + 20), s: 1.8 });
  lastSpawn = millis();
  nextGap = max(650, 1500 - dist * 1.6) * random(0.7, 1.2);
  if (type === 'chaser' || type === 'big' || type === 'pack' || type === 'faller') nextGap += 450;  //a breath after the tricky ones
}

function spawn() {
  if (PLATE) return spawnPlate();
  const pool = ['runner', 'runner', 'runner'];
  if (dist > 40) pool.push('flyer', 'flyer');
  if (dist > 120) pool.push('chaser', 'chaser');
  if (dist > 220) pool.push('big');
  const type = random(pool);
  const t = { type, ph: random(TWO_PI), dead: false, hitHarry: false, rot: 0, vr: 0, vy: 0, y: GROUND, s: 1.15 };
  if (type === 'runner') { t.x = VW + 60; t.vx = -(speed + random(60, 130)); }
  if (type === 'flyer') { t.x = VW + 60; t.vx = -(speed + random(20, 60)); t.s = 1; t.fy = GROUND - 150; }
  if (type === 'big') { t.x = VW + 100; t.vx = -(speed + 20); t.s = 1.8; }
  if (type === 'chaser') { t.vx = 280; t.x = -70 - t.vx * 1.1; }  //~1s of warning before it shows up
  turkeys.push(t);
  lastSpawn = millis();
  nextGap = max(800, 1700 - dist * 1.4) * random(0.85, 1.25);
  if (type === 'chaser' || type === 'big') nextGap += 400;  //give a breath after the tricky ones
}

function turkeyBox(t) {
  if (PLATE) {  //plates are wide and low
    const pw = PLATE_W * t.s, ph = pw * PLATE_ASPECT, w = pw * 0.4;
    if (t.type === 'flyer' || t.type === 'diver') { const y = t.type === 'flyer' ? flyY(t) : t.y; return { l: t.x - w, r: t.x + w, t: y - ph * 0.45, b: y + ph * 0.35 }; }
    return { l: t.x - w, r: t.x + w, t: t.y - ph * 0.85, b: t.y };
  }
  const w = 24 * t.s, h = 50 * t.s;
  if (t.type === 'flyer') { const y = flyY(t); return { l: t.x - w, r: t.x + w, t: y - 22 * t.s, b: y + 14 * t.s }; }
  return { l: t.x - w, r: t.x + w, t: t.y - h, b: t.y };
}

function flyY(t) { return t.fy + sin(t.ph * 0.5) * 10; }

function harryBox() {
  const fy = GROUND + harry.y;
  return { l: HX - 22, r: HX + 22, t: fy - 160, b: fy - 6 };
}

function overlap(a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; }

// ---------- Update ----------

function update(dt) {
  const now = millis();
  speed = min(SPEED_MAX, SPEED_START + dist * SPEED_PER_M);
  if (state === 'play') dist += speed * dt / PX_PER_M;
  worldX += (state === 'over' ? 0 : speed) * dt;
  const runFps = map(speed, SPEED_START, SPEED_MAX, RUN_FPS_START, RUN_FPS_MAX, true);
  harry.frameT += dt * (state === 'over' ? 0 : runFps);

  harry.vy += GRAV * dt; harry.y += harry.vy * dt;
  if (harry.y >= 0) { harry.y = 0; harry.vy = 0; harry.onGround = true; }

  if (state === 'play' && now - lastSpawn > nextGap) spawn();

  const slapping = state === 'play' && now - harry.slapAt < SLAP_MS;
  const fy = GROUND + harry.y;
  const slapBox = { l: HX + 5, r: HX + 140, t: fy - 190, b: fy + 5 };
  const hb = harryBox();
  const hurtable = now - harry.hurtAt > HURT_MS;

  for (const t of turkeys) {
    t.ph += dt * (t.type === 'flyer' ? 18 : 22);
    if (t.dead) {
      t.vy += GRAV * 0.7 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vr * dt;
      continue;
    }
    t.x += t.vx * dt;
    if (PLATE) movePlate(t, dt);
    const box = turkeyBox(t);
    if (slapping && !harry.slapped.has(t) && overlap(slapBox, box)) {
      harry.slapped.add(t);
      if (t.type === 'big') {
        popText(t.x, box.t - 10, PLATE ? 'TOO FULL!' : 'TOO BIG!', CREAM, 26);
        t.vx -= 30;
      } else {
        knock(t, box);
        continue;
      }
    }
    if (state === 'play' && !t.hitHarry && hurtable && overlap(hb, shrink(box, 6))) {
      t.hitHarry = true;
      ouch(t);
    }
  }
  turkeys = turkeys.filter(t => t.x > -500 && t.x < VW + 400 && t.y < VH + 200);

  for (const b of bits) {
    b.vy += 300 * dt; b.vx *= 0.98; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
    b.x -= (state === 'over' ? 0 : speed * 0.3) * dt; b.life -= dt;
  }
  bits = bits.filter(b => b.life > 0);
  pops = pops.filter(p => now - p.at < p.ms);
}

//the plate attacks that don't just run in a straight line
function movePlate(t, dt) {
  if (t.type === 'bouncer') {
    t.vy += GRAV * 0.55 * dt; t.y += t.vy * dt; t.rot -= dt * 5;
    if (t.y >= GROUND) { t.y = GROUND; t.vy = -t.bounce; crumbs(t.x, GROUND - 6, 4); }
  }
  if (t.type === 'diver') {
    //cruise high, then swoop down at Harry's head
    if (!t.diving && t.x < t.diveAt) { t.diving = true; t.vy = (GROUND - 120 - t.y) / ((t.x - HX) / -t.vx); }
    t.y += t.vy * dt;
  }
  if (t.type === 'faller' && t.falling) {
    t.vy += GRAV * 0.85 * dt; t.y += t.vy * dt; t.rot += dt * 3;
    if (t.y >= GROUND) {  //THUD, then charge
      t.y = GROUND; t.vy = 0; t.rot = 0; t.falling = false; t.type = 'runner';
      t.vx = -(speed + random(60, 120));
      popText(t.x, GROUND - 80, 'THUD!', CREAM, 30);
      crumbs(t.x, GROUND - 10, 10);
      shakeUntil = millis() + 160;
    }
  }
}

function shrink(b, n) { return { l: b.l + n, r: b.r - n, t: b.t + n, b: b.b - n }; }

function knock(t, box) {
  t.dead = true;
  t.vx = random(300, 520); t.vy = -random(650, 900); t.vr = random(10, 18);
  if (t.type === 'flyer') t.y = flyY(t) + 20;
  kos++;
  feathers((box.l + box.r) / 2, (box.t + box.b) / 2, 14);
  popText(min(t.x + 10, VW - 60), box.t - 14, random(BONK), CREAM, 30);
  shakeUntil = millis() + 90;
}

function ouch(t) {
  hearts--;
  harry.hurtAt = millis();
  feathers(HX, GROUND + harry.y - 90, 10);
  shakeUntil = millis() + 260;
  if (hearts <= 0) {
    state = 'over'; overAt = millis();
    harry.vy = -500; harry.onGround = false;
    const m = floor(dist);
    if (m > best) { best = m; newBest = true; try { localStorage.setItem('turkeytrot-best', best); } catch (e) {} }
    say('GOBBLED!');
  } else {
    say(random(OUCH));
  }
}

//feathers for drawn turkeys; roast crumbs, herbs and bits of plate for the plate draft
function crumbs(x, y, n) { feathers(x, y, n); }

function feathers(x, y, n) {
  const cols = PLATE ? ['#8A3A14', '#B8561E', '#D9822B', '#3A2A12', '#F2EEEA'] : ['#7A4A1E', '#BA7517', '#D85A30', '#EF9F27', '#FFFFFF'];
  for (let i = 0; i < n; i++) {
    bits.push({ x, y, vx: random(-220, 220), vy: random(-420, -80), r: random(TWO_PI), vr: random(-8, 8), col: random(cols), life: random(0.8, 1.5) });
  }
}

function popText(x, y, txt, col, size) { pops.push({ x, y, txt, col, size, at: millis(), ms: 700, kind: 'pop' }); }
function say(txt) { pops = pops.filter(p => p.kind !== 'say'); pops.push({ txt, at: millis(), ms: 1300, kind: 'say' }); }

// ---------- Draw ----------

function draw() {
  update(min(deltaTime, 50) / 1000);

  background(INK);
  push();
  translate(ox, oy); scale(sc);
  drawingContext.save();
  drawingContext.beginPath(); drawingContext.rect(0, 0, VW, VH); drawingContext.clip();

  push();
  if (millis() < shakeUntil) translate(random(-4, 4), random(-4, 4));
  drawWorld();
  for (const t of turkeys) if (t.type === 'big' && !t.dead) drawTurkey(t);
  drawHarry();
  for (const t of turkeys) if (!(t.type === 'big' && !t.dead)) drawTurkey(t);
  drawBits();
  drawPops();
  pop();

  drawControls();
  if (state === 'title') drawTitle();
  if (state === 'play') { drawHud(); drawWarnings(); }
  if (state === 'over') { drawHud(); drawOver(); }

  drawingContext.restore();
  pop();
  if (coarse && width > height) drawRotate();
}

// ---------- World ----------

//A collage: photo cut-outs on paper, stacked back to front
function drawWorld() {
  image(BG.sky, 0, 0, VW, BG.sky.height / 2);
  strip(BG.range, FAR_Y - BG.range.height / 2, RANGE_PAR);
  //mountain pieces, looping in the distance
  const cycle = FAR.reduce((s, p) => s + BG[p.img].width / 2 + p.gap, 0);
  let x = -((worldX * FAR_PAR) % cycle) - cycle;
  while (x < VW) {
    for (const p of FAR) {
      const im = BG[p.img], w = im.width / 2, h = im.height / 2;
      if (x < VW && x + w > 0) image(im, x, FAR_Y - h, w, h);
      x += w + p.gap;
    }
  }
  strip(BG.sand, SAND_Y, SAND_PAR);
  strip(BG.road, ROAD_Y, 1);
  //lane dashes: little paper strips, each laid down slightly crooked
  const ds = 74, base = floor(worldX / ds);
  noStroke();
  for (let i = 0, dx = -(worldX % ds); dx < VW + ds; dx += ds, i++) {
    push(); translate(dx + 19, GROUND + 50); rotate((hash(base + i) - 0.5) * 0.08);
    fill(43, 29, 20, 70); rect(-18, -1, 40, 8, 1);
    fill('#FFFAEE'); rect(-20, -4, 40, 8, 1);
    pop();
  }
}

//a layer that repeats left to right, scrolling at par x the road speed
function strip(im, y, par) {
  const w = im.width / 2, h = im.height / 2;
  for (let x = -((worldX * par) % w); x < VW; x += w) image(im, x, y, w, h);
}

function hash(n) { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); }

// ---------- Turkeys ----------

function drawTurkey(t) {
  if (PLATE) return drawPlate(t);
  groundShadow(t, 50 * t.s);
  const dir = t.type === 'chaser' ? 1 : -1;   //chasers run right, everyone else runs left
  const flying = t.type === 'flyer';
  const baseY = flying && !t.dead ? flyY(t) + 26 * t.s : t.y;
  push();
  translate(t.x, baseY);
  if (t.dead) { translate(0, -26 * t.s); rotate(t.rot); translate(0, 26 * t.s); }
  scale(dir * t.s, t.s);
  //legs
  stroke('#E8A33A'); strokeWeight(3.5); strokeCap(ROUND);
  if (flying || t.dead) { line(-4, -12, -8, 2); line(4, -12, 0, 2); }
  else { const k = sin(t.ph) * 9; line(-3, -14, -3 + k, 0); line(4, -14, 4 - k, 0); }
  noStroke();
  //tail fan
  const cols = ['#BA7517', '#D85A30', '#EF9F27', '#D85A30', '#BA7517'];
  for (let i = 0; i < 5; i++) {
    push(); translate(-12, -30); rotate(-PI / 2 - 0.9 + i * 0.42 - (flying ? 0.3 : 0));
    fill(cols[i]); ellipse(20, 0, 38, 14);
    pop();
  }
  //body
  fill('#7A4A1E'); ellipse(0, -27, 46, 34);
  //wing
  push(); translate(-2, -30);
  rotate(flying && !t.dead ? -0.6 + sin(t.ph) * 0.9 : 0.25);
  fill('#5E3815'); ellipse(-6, 0, 30, 16);
  pop();
  //head and neck
  fill('#7A4A1E'); ellipse(14, -40, 14, 22); circle(18, -52, 18);
  fill('#EF9F27'); triangle(25, -55, 34, -51, 25, -48);
  fill('#E24B4A'); ellipse(26, -43, 6, 13);
  fill('#FFFFFF'); circle(20, -55, 7);
  fill(INK); circle(21.5, -55, 3.5);
  //angry eyebrow, they mean business
  stroke(INK); strokeWeight(2); line(15, -61, 24, -58);
  noStroke();
  if (t.type === 'big') { fill('#FFFFFF'); textAlign(CENTER, CENTER); type(9); push(); scale(dir, 1); text('TOM', 0, -24); pop(); }
  pop();
}

//a soft shadow on the road under each enemy, so they sit on the ground in the collage
function groundShadow(t, w) {
  if (t.dead) return;
  const h = GROUND - (t.type === 'flyer' ? flyY(t) : t.y);
  const air = constrain(1 - h / 450, 0.25, 1);          //the higher it is, the smaller and fainter
  noStroke(); fill(43, 29, 20, 55 * air);
  ellipse(t.x, GROUND + 2, w * air, 9 * air);
  if (t.falling) {  //a plate is about to drop here: pulse a warning ring round its shadow
    const p = 0.5 + 0.5 * sin(millis() / 70);
    noFill(); stroke(216, 67, 43, 150 + 100 * p); strokeWeight(3);
    ellipse(t.x, GROUND + 2, w * (0.6 + 0.5 * air) + 10 * p, 14 + 6 * p);
    noStroke();
  }
}

//The roast turkey photo on its plate. Runners and chasers waddle in quick hops, Big Tom thuds along
//in slow heavy ones, flyers and divers sail like a tilted frisbee with speed lines behind them,
//bouncers and sky-drops spin through the air.
function drawPlate(t) {
  const pw = PLATE_W * t.s, ph = pw * PLATE_ASPECT;
  const flying = t.type === 'flyer' || t.type === 'diver';
  const tumbling = t.type === 'bouncer' || t.falling;   //spinning through the air
  const dir = t.type === 'chaser' ? -1 : 1;           //chasers run right, so flip them to lead with the drumsticks
  const beat = t.type === 'big' ? 0.3 : 0.5;          //Big Tom hops slower
  const hopH = (t.type === 'big' ? 22 : 16) * t.s * (t.hop || 1);
  const hop = flying || tumbling || t.dead ? 0 : abs(sin(t.ph * beat)) * hopH;
  groundShadow(t, pw * 0.8 * (1 - hop / (hopH * 2.5)));
  push();
  if (t.dead || tumbling) {
    translate(t.x, t.y - ph / 2); rotate(t.rot); translate(0, ph / 2);
  } else if (flying) {
    const y = t.type === 'flyer' ? flyY(t) : t.y;
    translate(t.x, y + ph * 0.35);
    rotate(t.diving ? -0.5 : -0.22 + sin(t.ph * 0.5) * 0.12);   //divers point their nose down at Harry
    //speed lines trailing behind
    stroke(255, 250, 238, 200); strokeWeight(3); strokeCap(ROUND);
    for (let i = 0; i < 3; i++) { const ly = -ph * 0.25 - i * 9, lx = pw * 0.45 + 8 + (i % 2) * 8; line(lx, ly, lx + 22, ly); }
    noStroke();
  } else {
    translate(t.x, t.y - hop);
    //tip forward on the way up, squash a little on landing
    rotate(-dir * cos(t.ph * beat) * 0.15 * Math.sign(sin(t.ph * beat)));
    const squash = hop < hopH * 0.15 ? 1 : 0;
    scale(1 + 0.06 * squash, 1 - 0.06 * squash);
  }
  scale(dir, 1);
  image(BG.plate, -pw / 2, -ph, pw, ph);
  pop();
}

// ---------- Harry ----------

//Harry's cut-out frames share one canvas (see tools/make_assets.py), so they stay lined up.
//The run loops Stretch -> Mid -> End on each leg; frames whose back foot hangs low get lifted
//so his feet stay on the road (manifest "lift"), and each is lined up on his torso ("shiftX").
function drawHarry() {
  const now = millis();
  const H = man.harry, k = HARRY_SCALE;
  const punching = state === 'play' && now - harry.slapAt < PUNCH_SHOW;
  const hurt = now - harry.hurtAt < HURT_MS;
  const over = state === 'over';
  if (hurt && !over && floor(now / 90) % 2 === 0) return;  //blink while invulnerable

  let name = `run-${floor(harry.frameT) % RUN_FRAMES + 1}`, rot = 0.03;
  if (!harry.onGround || over) { name = 'jump'; rot = constrain(harry.vy / 5000, -0.12, 0.12); }
  if (punching) { name = `punch-${harry.punchSide}`; rot = 0.06; }

  push();
  translate(HX, GROUND + harry.y);
  if (over) { const t = min(1, (now - overAt) / 500); translate(-15 * t, -38 * t); rotate(HALF_PI * t); }  //faceplant
  else if (hurt && now - harry.hurtAt < 350) { rotate(-0.3); tint(255, 170, 160); }
  else rotate(rot);
  //shiftX lines every run frame up on his torso, so he doesn't slide forward and snap back each stride
  image(HARRY[name], (-H.bodyX - H.shiftX[name]) * k, (-H.footY - H.lift[name]) * k, H.w * k, H.h * k);
  noTint();
  pop();

  if (punching) {  //swoosh lines in front of the fist
    stroke(255, 255, 255, 220); strokeWeight(3);
    const y = GROUND + harry.y - 122;
    for (let i = 0; i < 3; i++) line(HX + 100 + i * 7, y - 14 + i * 14, HX + 128 + i * 7, y - 14 + i * 14);
    noStroke();
  }
}

// ---------- Effects ----------

function drawBits() {
  noStroke();
  for (const b of bits) {
    push(); translate(b.x, b.y); rotate(b.r);
    fill(b.col); ellipse(0, 0, 12, 4);
    pop();
  }
}

function drawPops() {
  const now = millis();
  textAlign(CENTER, CENTER);
  for (const p of pops) {
    const k = (now - p.at) / p.ms;
    if (p.kind === 'pop') {
      const a = 255 * (1 - k * k);
      outlined(p.txt, p.x, p.y - k * 40, p.size * (1 + 0.3 * min(1, k * 4)), color(p.col), a);
    } else {
      //speech bubble above Harry, kept on screen
      type(20);
      const w = textWidth(p.txt) + 26;
      const x = constrain(HX + 60, w / 2 + 10, VW - w / 2 - 10), y = GROUND + harry.y - 250;
      fill(255, 255, 255, 240); noStroke();
      rect(x - w / 2, y - 18, w, 36, 18);
      triangle(HX + 4, y + 14, HX + 22, y + 14, HX + 2, y + 32);
      fill(INK); text(p.txt, x, y + 1);
    }
  }
}

//KC Lard for big type, Geist Mono (bold) for anything smaller than SMALL
function type(size) {
  if (size < SMALL) { textFont(MONO); textStyle(BOLD); }
  else { textFont(DISPLAY); textStyle(NORMAL); }
  textSize(size);
}

function outlined(txt, x, y, size, col, a = 255) {
  type(size);
  stroke(43, 29, 20, a); strokeWeight(size * 0.22); strokeJoin(ROUND);
  col.setAlpha(a); fill(col);
  text(txt, x, y);
  noStroke();
}

// ---------- Screens ----------

function drawHud() {
  for (let i = 0; i < HEARTS; i++) drumstick(28 + i * 36, 60, i < hearts);
  textAlign(CENTER, CENTER);
  outlined(`${floor(dist)} m`, VW / 2, 60, 30, color(CREAM));
  textAlign(RIGHT, CENTER);
  outlined(`${kos}`, VW - 18, 52, 26, color(CREAM));
  outlined('PUNCHED', VW - 18, 76, 11, color(CREAM));
}

function drumstick(x, y, full) {
  push(); translate(x, y); rotate(-0.6);
  noStroke();
  fill(full ? '#FFFFFF' : 'rgba(255,255,255,0.35)');
  rect(-3, 4, 6, 14, 2); circle(-4, 19, 7); circle(4, 19, 7);
  fill(full ? '#B8651E' : 'rgba(80,50,30,0.45)');
  ellipse(0, -4, 22, 26);
  pop();
}

function drawWarnings() {
  for (const t of turkeys) {
    if (t.type !== 'chaser' || t.dead || t.x > -20) continue;
    const pulse = 1 + 0.15 * sin(millis() / 60);
    push(); translate(26, GROUND - 40); scale(pulse);
    noStroke(); fill(RED); circle(0, 0, 40);
    fill('#FFFFFF'); textAlign(CENTER, CENTER); type(30); text('!', 0, 1);
    pop();
    textAlign(CENTER, CENTER); outlined('BEHIND YOU!', VW / 2, 300, 30 * pulse, color('#FFFFFF'));
  }
}

//The bottom panel: big JUMP / PUNCH buttons where the thumbs are
function drawControls() {
  const now = millis();
  noStroke(); fill(INK); rect(0, ROAD_BOTTOM, VW, VH - ROAD_BOTTOM);
  fill('#4A3426'); rect(0, ROAD_BOTTOM, VW, 5);
  for (const b of BTNS) {
    const lit = pressedSide === b.side && now - pressedAt < 140;
    const y = BTN_Y + (lit ? 4 : 0);
    if (!lit) { fill('#1A110B'); rect(b.x - BTN_W / 2, BTN_Y - BTN_H / 2 + 7, BTN_W, BTN_H, 26); }
    fill(b.side === 'left' ? CREAM : ORANGE);
    rect(b.x - BTN_W / 2, y - BTN_H / 2, BTN_W, BTN_H, 26);
    fill(INK); textAlign(CENTER, CENTER); type(30);
    text(b.label, b.x, y + 1);
  }
}

function drawTitle() {
  fill(43, 29, 20, 120); noStroke(); rect(0, 0, VW, ROAD_BOTTOM);
  textAlign(CENTER, CENTER);
  outlined('HARRY STYLES', VW / 2, 140, 46, color(CREAM));
  outlined('TURKEY', VW / 2, 202, 70, color(ORANGE));
  outlined('TROT', VW / 2, 270, 70, color(ORANGE));
  outlined('The turkeys are attacking.', VW / 2, 330, 16, color(CREAM));
  outlined('Keep running.', VW / 2, 354, 16, color(CREAM));
  const k = 1 + 0.06 * sin(millis() / 180);
  outlined('TAP TO START', VW / 2, 420, 28 * k, color('#FFFFFF'));
  if (best > 0) outlined(`BEST ${best} m`, VW / 2, 460, 15, color(CREAM));
}

function drawOver() {
  const k = min(1, (millis() - overAt) / 400);
  fill(43, 29, 20, 150 * k); noStroke(); rect(0, 0, VW, ROAD_BOTTOM);
  if (k < 1) return;
  textAlign(CENTER, CENTER);
  outlined('GOBBLED!', VW / 2, 170, 62, color(ORANGE));
  outlined(`You ran ${floor(dist)} m`, VW / 2, 236, 17, color(CREAM));
  outlined(`and punched ${kos} turkey${kos === 1 ? '' : 's'}`, VW / 2, 262, 17, color(CREAM));
  outlined(newBest ? 'NEW BEST!' : `BEST ${best} m`, VW / 2, 312, 24, color(newBest ? '#FFE27A' : CREAM));
  if (millis() - overAt > 700) {
    const p = 1 + 0.06 * sin(millis() / 180);
    outlined('TAP TO RUN AGAIN', VW / 2, 390, 28 * p, color('#FFFFFF'));
  }
}

//Shown only on a phone held sideways
function drawRotate() {
  fill(INK); noStroke(); rect(0, 0, width, height);
  push(); translate(width / 2, height / 2 - 40);
  rotate(HALF_PI * (0.5 + 0.5 * sin(millis() / 500)));
  noFill(); stroke(CREAM); strokeWeight(4); rect(-28, -48, 56, 96, 10);
  pop();
  noStroke(); fill(CREAM); textAlign(CENTER, CENTER); type(17);
  text('Turn your phone upright', width / 2, height / 2 + 50);
}
