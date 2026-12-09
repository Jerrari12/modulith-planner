/* =========================================================================
   K-CUP LIDS - the foil tops of the cups shown in a K-cup insert (2026-12-08)
   =========================================================================
   Joey, looking at the plain white cups under the glass top: "can we do something fun with the k-cups, like Jerrari
   Medium Roast, or like Modulith Mocha with logos as foil cover tops, kind of like real k-cup foil covers?", then of the
   first drawing, which set each logo on a white plate: "we should have the logos without the white behind them, either
   as vector or as png right?", and "is there anything we can do with a gen2 logo as a fun throwback easteregg?".

   The cups are an illustration (generate.js: instances of type 'KCup', `prop: true`, never billed, never clickable), so
   their lids are too: a disc on each cup's rim wearing one of the drawings below. Each is brushed foil in the roast's
   colour with a crimped sealing ring, a logo drawn straight from its vector file onto the foil (the files have no
   background of their own; a logo's white letters are the logo's), and the blend's name.

   THE THROWBACK. One cup in a build wears the GEN2 logo, "The original blend": the cup at THROWBACK_AT in the order the
   cups are drawn. A 2W insert alone shows five cups, so it appears once a build shows seven: a 4W insert, or a second
   drawer of cups. It is found, not announced.

   THE RARE ONES (Joey: "any other fun k-cup idea, or extremely rare ones, maybe super easter egg ones related to me,
   my account, my history, or something? how about Hot Makes?"). Hot Makes, the live show he hosts, is one of the
   blends, wearing the show's own logo on the show's own blue (he sent the logo as an Illustrator file; img/hotmakes-logo.svg
   is its outlines without the blue square behind them, which the lid's foil is instead). A rare lid is a build's own: the build's id is hashed to a number (rareFor), and a build whose number falls
   in a rare lid's share wears it on the cup at RARE_AT, every time that build is opened, on anyone's screen. So a
   rare cup can be shown to someone by sharing the build. Nothing is rolled at load, and a build without an id has none.

   JOEY'S SECOND PASS (2026-12-08, on the drawn set). Kept as drawn: the foil and its crimped rim, First Layer Dark Roast
   ("my favorite"), MODULITH Mocha, Layer Line Latte ("exactly as drawn"), silver Jerrari beside gold Founder's Reserve,
   GEN2 on the seventh cup, and both rare lids at their odds. Changed: Spaghetti Roast gets "a tiny tangle of filament
   beneath the name" and the rim "Tasting notes: PLA" in place of its odds; on Hot Makes LIVE ROAST grows, "so the
   coffee pun survives at Planner size" (the hashtag came off with it, then went back on his next word). Added: QuickLock Quick Brew in the turn, rim "Freshly clicked
   into place"; and Club Reserve, "a quiet nod to a Club design already in the build", on "a different cup position so
   it can appear alongside a rare lid", not in gold ("I'd save gold for Founder's Reserve"). "Make the rare outcomes
   mutually exclusive ... The third cup can then be ordinary, gold, or spaghetti, and its identity stays consistent when
   the build is reopened or shared": rareFor gives each rare lid its own stretch of the build's number, and the number
   comes from the id alone, so the odds hold among builds of any size that have a third cup.

   NO THREE IMPORT and no DOM: drawLid takes any 2D context, so node can run every drawing against a recording context
   (test/kcup-lid.test.mjs). The stage (main.js attachCupLids) loads the logos, makes the canvases and the discs.
   ========================================================================= */

export const LID_SIZE = 512;
/* the logo files, by the key a design names (relative to the page, as index.html's own <img> tags are) */
export const LID_LOGOS = Object.freeze({
  jerrari: 'img/jerrari-logo.svg',
  modulith: 'img/modulith-logo.svg',
  square: 'img/modulith-square.svg',
  gen2: 'img/gen2-logo-bright.svg',
  hotmakes: 'img/hotmakes-logo.svg',
});
const DISPLAY = '800 {s}px Archivo, sans-serif', BOLD = '700 {s}px Archivo, sans-serif', MONO = '600 {s}px "IBM Plex Mono", monospace';
const font = (f, s) => f.replace('{s}', String(s));
/** the fonts a lid is drawn in, for the stage to load before it draws (a canvas does not wait for a web font) */
export const LID_FONTS = Object.freeze([font(DISPLAY, 46), font(BOLD, 34), font(MONO, 22)]);

/* Each design: the foil's colour, and its marks in drawing order.
     logo: [key, cx, cy, maxW, maxH]     text: [words, cy, font, size, colour]     top / bottom: [words, font, size, colour]
     tangle: [cx, cy, w, h]   a snarl of filament (Spaghetti Roast)
   cx, cy are offsets from the lid's centre, in the 512 px drawing. A colour that is a list is a gradient, bottom to top. */
export const LID_DESIGNS = Object.freeze([
  { id: 'jerrari', name: 'Jerrari Medium Roast', foil: '#c9ccd2',
    logo: ['jerrari', 0, -6, 132, 226],
    top: ['JERRARI', DISPLAY, 46, '#2c2d31'], bottom: ['MEDIUM ROAST', BOLD, 34, '#2c2d31'] },
  { id: 'mocha', name: 'MODULITH Mocha', foil: '#7a5238',
    logo: ['modulith', 0, -28, 318, 70],
    text: [['MOCHA', 62, DISPLAY, 78, '#fff3e4']],
    top: ['STACKS WELL WITH MORNINGS', MONO, 22, '#f2dcc6'], bottom: ['SINGLE SERVE · 1W', MONO, 22, '#f2dcc6'] },
  { id: 'hotmakes', name: 'Hot Makes Live Roast', foil: '#0094d9',   // the logo's own blue (its artboard's background)
    logo: ['hotmakes', 0, -22, 330, 330],   // the artwork fills the middle of its square: about 300 x 190 here
    text: [['LIVE ROAST', 118, DISPLAY, 40, '#ffffff']],
    // the hashtag came off in Joey's second pass and went back on his next word: "lets add #hotmakes back to the hotmakes k-cup"
    top: ['BREWED LIVE · BI-WEEKLY', MONO, 22, '#ffffff'], bottom: ['#HOTMAKES', MONO, 22, '#f8ef1a'] },
  { id: 'quickbrew', name: 'QuickLock Quick Brew', foil: '#0f766e',
    logo: ['square', 0, -52, 130, 102],
    text: [['QUICKLOCK', 42, DISPLAY, 44, '#ffffff'], ['QUICK BREW', 90, DISPLAY, 40, '#ffd400']],
    top: ['FRESHLY CLICKED INTO PLACE', MONO, 22, '#d5f5ef'] },
  { id: 'latte', name: 'Layer Line Latte', foil: '#e7dccb',
    logo: ['square', 0, -44, 150, 118],
    text: [['LAYER LINE', 50, DISPLAY, 44, '#2c2d31'], ['LATTE', 98, DISPLAY, 44, '#ff6a1a']],
    top: ['SMOOTH · 0.2 MM', MONO, 22, '#2c2d31'] },
  { id: 'dark', name: 'First Layer Dark Roast', foil: '#2c2d31',
    logo: ['square', 0, -50, 140, 110],
    text: [['FIRST LAYER', 46, DISPLAY, 40, '#ffffff'], ['DARK ROAST', 92, DISPLAY, 40, '#ff6a1a']],
    top: ['BOLD · STICKS TO THE BED', MONO, 22, '#d7d8dc'] },
]);
/* the throwback: the system's first name, on the one cup that keeps it */
export const LID_THROWBACK = Object.freeze({ id: 'gen2', name: 'GEN2 Original Blend', foil: '#1d2540',
  logo: ['gen2', 0, 2, 330, 166],
  top: ['THE ORIGINAL BLEND', BOLD, 30, '#f4f4f5'], bottom: ['THROWBACK ROAST', MONO, 22, '#f16a35'] });
export const THROWBACK_AT = 6;   // the 7th cup drawn
/* the rare lids, with the share of builds that wear each (`odds`: one build in that many). Checked in this order, on
   separate stretches of the build's number, so a build wears one at most. */
export const LID_RARE = Object.freeze([
  { id: 'spaghetti', name: 'Spaghetti Roast', odds: 500, foil: '#b23a2e',
    logo: ['square', 0, -84, 104, 82],
    text: [['SPAGHETTI', -6, DISPLAY, 46, '#fff3e4'], ['ROAST', 38, DISPLAY, 46, '#ffd400']],
    tangle: [0, 106, 170, 58],
    top: ['THE FAILED PRINT BLEND', MONO, 22, '#ffe3d6'], bottom: ['TASTING NOTES: PLA', MONO, 22, '#ffe3d6'] },
  { id: 'founder', name: "Founder's Reserve", odds: 20, foil: '#c9a24a',
    logo: ['jerrari', 0, -8, 124, 212],
    top: ["FOUNDER'S RESERVE", DISPLAY, 34, '#2c2416'], bottom: ['SINCE 2019', BOLD, 34, '#2c2416'] },
]);
export const RARE_AT = 2;   // the 3rd cup drawn
/* the Club's nod: on a build that already wears a Club design (the stage says which builds: main.js clubInBuild), on a cup
   of its own so it can sit beside a rare lid. The Club's blue, not gold. */
export const LID_CLUB = Object.freeze({ id: 'club', name: 'Club Reserve', foil: '#1d5fd1',
  logo: ['square', 0, -52, 130, 102],
  text: [['CLUB', 44, DISPLAY, 54, '#ffffff'], ['RESERVE', 92, DISPLAY, 38, '#cfe0ff']],
  top: ['FOR THE CLUB · THANK YOU', MONO, 22, '#e3ecff'] });
export const CLUB_AT = 4;   // the 5th cup drawn

/* a build's number in [0, 1), from its id: FNV-1a over the id's characters, then one avalanche round. The same id gives
   the same number on every machine; an empty or missing id gives null (no rare lid). */
export function lidRoll(seed) {
  const str = seed == null ? '' : String(seed);
  if (!str) return null;
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** the rare lid a build wears, or null: each rare lid owns the stretch [start, start + 1/odds) of the build's number */
export function rareFor(seed) {
  const r = lidRoll(seed);
  if (r == null) return null;
  let start = 0;
  for (const d of LID_RARE) { if (r >= start && r < start + 1 / d.odds) return d; start += 1 / d.odds; }
  return null;
}

/** the design the k-th cup of a build wears: the blends in turn, with the throwback on its cup, the build's rare lid on
    its cup if the build has one, and the Club's on its cup if `club`. The turn passes over those cups, so the blends
    keep their order whichever of them a build has. */
export function lidDesignAt(k, seed = null, { club = false } = {}) {
  const rare = rareFor(seed);
  const special = new Map([[THROWBACK_AT, LID_THROWBACK], ...(rare ? [[RARE_AT, rare]] : []), ...(club ? [[CLUB_AT, LID_CLUB]] : [])]);
  if (special.has(k)) return special.get(k);
  let before = 0; for (const at of special.keys()) if (at < k) before++;
  return LID_DESIGNS[(k - before) % LID_DESIGNS.length];
}
/** how far the k-th cup is turned in its hole, in degrees: nobody drops a cup in square */
export const lidTurnAt = (k) => (k * 137 + 23) % 360;

/* words round the top of the lid, or (bottom) round its lower edge, reading left to right, on a circle of radius r */
function arcText(c, R, words, r, f, fill, bottom) {
  c.save(); c.font = f; c.fillStyle = fill; c.textAlign = 'center'; c.textBaseline = 'middle';
  const chars = [...words], widths = chars.map((ch) => c.measureText(ch).width * 1.1), total = widths.reduce((x, w) => x + w, 0);
  let a = -total / r / 2;
  chars.forEach((ch, i) => {
    a += widths[i] / r / 2; c.save();
    if (bottom) { c.translate(R + r * Math.sin(a), R + r * Math.cos(a)); c.rotate(-a); } else { c.translate(R + r * Math.sin(a), R - r * Math.cos(a)); c.rotate(a); }
    c.fillText(ch, 0, 0); c.restore(); a += widths[i] / r / 2;
  });
  c.restore();
}
/* brushed foil: the print in the blend's colour, inside a bare silver band where a lid is sealed to its cup (the photo of a
   real cup Joey sent, 2026-12-08: the print stops short of the rim, and the rim is plain crimped foil); a sheen round
   both, fine streaks from the centre, and the crimps */
const RIM = 30, RIM_FOIL = '#d4d7dc';
function foil(c, S, tint) {
  const R = S / 2;
  c.save(); c.beginPath(); c.arc(R, R, R, 0, Math.PI * 2); c.clip();
  c.fillStyle = RIM_FOIL; c.fillRect(0, 0, S, S);
  c.fillStyle = tint; c.beginPath(); c.arc(R, R, R - RIM, 0, Math.PI * 2); c.fill();
  if (typeof c.createConicGradient === 'function') {   // (Safari before 16.1 has none: the lid keeps its flat tint and its ring)
    const g = c.createConicGradient(0.6, R, R);
    ['rgba(255,255,255,.55)', 'rgba(0,0,0,.18)', 'rgba(255,255,255,.4)', 'rgba(0,0,0,.22)', 'rgba(255,255,255,.5)', 'rgba(0,0,0,.15)', 'rgba(255,255,255,.55)'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
    c.globalCompositeOperation = 'overlay'; c.fillStyle = g; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'source-over';
  }
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;
  for (let i = 0; i < 360; i += 1.5) { const a = i * Math.PI / 180; c.beginPath(); c.moveTo(R + 40 * Math.cos(a), R + 40 * Math.sin(a)); c.lineTo(R + R * Math.cos(a), R + R * Math.sin(a)); c.stroke(); }
  c.lineWidth = 2;   // the crimps: a dark and a light tick by turns round the bare band
  for (let i = 0; i < 360; i += 3) { const a = i * Math.PI / 180; c.strokeStyle = (i / 3) % 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(R + (R - RIM + 3) * Math.cos(a), R + (R - RIM + 3) * Math.sin(a)); c.lineTo(R + (R - 2) * Math.cos(a), R + (R - 2) * Math.sin(a)); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(R, R, R - RIM, 0, Math.PI * 2); c.stroke();   // where the print ends
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 3; c.beginPath(); c.arc(R, R, R - 1.5, 0, Math.PI * 2); c.stroke();    // the lid's cut edge
  c.restore();
}

/* THE WRINKLES (Joey, with a photo of a real cup: "and a wrinkled, kind of like a foil textured top?"). A foil lid is never
   flat: it carries a few soft creases from being pressed on, a slight crumple all over, and tight pleats round the rim
   where it is sealed. lidWrinkles is that surface as heights; lidNormals turns it into the normal map the stage lays under
   the lid's gloss. Seeded and pure, so every machine draws the same lid and node can test it. One map serves every lid:
   each cup is turned in its hole (lidTurnAt), so no two show the same creases the same way round. */
const rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
/** heights, size x size, row by row from the top (a Float32Array): about -1 to 1, zero outside the lid */
export function lidWrinkles(size = 256, seed = 7) {
  const rand = rng(seed), h = new Float32Array(size * size);
  // short creases: a ridge or a valley along part of a line
  // (few, soft and shallow: the first cut had sixteen sharp ones and read as crumpled cellophane over the logos)
  const creases = Array.from({ length: 7 }, () => { const a = rand() * Math.PI; return { nx: Math.cos(a), ny: Math.sin(a), o: (rand() - 0.5) * 1.5, w: 0.035 + rand() * 0.05, amp: (rand() < 0.5 ? -1 : 1) * (0.1 + rand() * 0.14), c: (rand() - 0.5) * 1.2, len: 0.2 + rand() * 0.35 }; });
  // the crumple: smooth noise on a coarse lattice, two sizes
  const lat = (n) => { const g = Float32Array.from({ length: (n + 1) * (n + 1) }, () => rand() * 2 - 1); return (u, v) => { const x = (u * 0.5 + 0.5) * n, y = (v * 0.5 + 0.5) * n, x0 = Math.min(n - 1, Math.max(0, Math.floor(x))), y0 = Math.min(n - 1, Math.max(0, Math.floor(y))), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), at = (i, j) => g[j * (n + 1) + i]; return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; }; };
  const big = lat(5), small = lat(13), phase = rand() * Math.PI * 2;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size * 2 - 1, v = (j + 0.5) / size * 2 - 1, r = Math.hypot(u, v);
    if (r > 1) continue;
    let z = 0.16 * big(u, v) + 0.05 * small(u, v);
    for (const k of creases) { const d = u * k.nx + v * k.ny - k.o, t = -u * k.ny + v * k.nx - k.c; z += k.amp * Math.exp(-(d * d) / (k.w * k.w)) * Math.exp(-(t * t) / (k.len * k.len)); }
    // the creases and the crumple die away into the sealed band, where the pleats take over
    const seal = Math.min(1, Math.max(0, (r - 0.8) / 0.1)), flat = seal * seal * (3 - 2 * seal);
    z = z * (1 - 0.8 * flat) + 0.16 * flat * Math.sin(Math.atan2(v, u) * 60 + phase);
    h[j * size + i] = z;
  }
  return h;
}
/** a tangent-space normal map from heights: RGBA bytes, size x size. `strength` is how steep the wrinkles read. */
export function lidNormals(h, size, strength = 1.0) {
  const out = new Uint8ClampedArray(size * size * 4), at = (i, j) => h[Math.min(size - 1, Math.max(0, j)) * size + Math.min(size - 1, Math.max(0, i))];
  const k = strength * size / 64;   // a slope of one height unit across 1/64 of the lid tips the surface 45 degrees at strength 1
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const dx = (at(i + 1, j) - at(i - 1, j)) * 0.5 * k, dy = (at(i, j + 1) - at(i, j - 1)) * 0.5 * k, inv = 1 / Math.hypot(dx, dy, 1), p = (j * size + i) * 4;
    out[p] = Math.round((-dx * inv * 0.5 + 0.5) * 255); out[p + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255); out[p + 2] = Math.round((inv * 0.5 + 0.5) * 255); out[p + 3] = 255;
  }
  return out;
}

/* a snarl of filament: three strands wandering over and under each other inside a box, each a dark line with the
   filament's colour on top so the crossings read. The same snarl every time (its numbers are fixed, not random). */
function tangle(c, R, dx, dy, w, h) {
  const strands = [['#ffd400', 3, 5, 0.4, 1.9], ['#ff8a1a', 5, 4, 2.1, 0.3], ['#fff3e4', 4, 7, 1.2, 2.6]];
  c.save(); c.translate(R + dx, R + dy); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [col, a, b, pa, pb] of strands) for (const [style, width] of [['rgba(60,12,6,.55)', 8], [col, 5]]) {
    c.strokeStyle = style; c.lineWidth = width; c.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i / 120 * Math.PI * 2, wob = 0.82 + 0.18 * Math.sin(3 * t + pa);
      const x = Math.sin(a * t + pa) * w / 2 * wob, y = Math.sin(b * t + pb) * h / 2 * wob;
      if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  }
  c.restore();
}

/** Draw one lid into a 2D context `size` px square. `logos` maps a LID_LOGOS key to a loaded image (anything
    drawImage takes, with a width and a height); a logo that did not load is left out and the lid keeps its words. */
export function drawLid(c, design, logos = {}, size = LID_SIZE) {
  const k = size / LID_SIZE, R = LID_SIZE / 2;
  c.save(); c.scale(k, k);
  foil(c, LID_SIZE, design.foil);
  if (design.logo) {
    const [key, dx, dy, maxW, maxH] = design.logo, im = logos[key];
    if (im && im.width > 0 && im.height > 0) { const s = Math.min(maxW / im.width, maxH / im.height); c.drawImage(im, R + dx - im.width * s / 2, R + dy - im.height * s / 2, im.width * s, im.height * s); }
  }
  if (design.tangle) tangle(c, R, ...design.tangle);
  for (const [words, dy, f, s, fill] of design.text || []) {
    c.font = font(f, s); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (Array.isArray(fill)) { const g = c.createLinearGradient(0, R + dy + s / 2, 0, R + dy - s / 2); fill.forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col)); c.fillStyle = g; } else c.fillStyle = fill;
    c.fillText(words, R, R + dy);
  }
  if (design.top) arcText(c, R, design.top[0], design.top[1] === MONO ? 186 : 180, font(design.top[1], design.top[2]), design.top[3], false);
  if (design.bottom) arcText(c, R, design.bottom[0], design.bottom[1] === MONO ? 188 : 182, font(design.bottom[1], design.bottom[2]), design.bottom[3], true);
  c.restore();
}

/** An SVG's text with a width and a height written from its viewBox: Firefox will not draw an SVG image that has no
    intrinsic size onto a canvas, and the logo files carry only a viewBox. Returns the text unchanged when it has both
    already, or no viewBox to read. */
export function sizedSvg(text) {
  const tag = /<svg\b[^>]*>/i.exec(text);
  if (!tag || (/\swidth=/.test(tag[0]) && /\sheight=/.test(tag[0]))) return text;
  const vb = /viewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(tag[0]);
  if (!vb) return text;
  return text.replace(tag[0], tag[0].replace(/<svg\b/i, `<svg width="${vb[1]}" height="${vb[2]}"`));
}
