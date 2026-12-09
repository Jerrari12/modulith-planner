/* THE K-CUPS' FOIL LIDS (2026-12-08, js/kcup-lid.js): Joey's two blends, two more, and the GEN2 throwback on one cup.
 * Plain node (the deploy's unit job has no packages): every drawing runs against a context that records its calls.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LID_SIZE, LID_LOGOS, LID_FONTS, LID_DESIGNS, LID_THROWBACK, LID_RARE, LID_CLUB, THROWBACK_AT, RARE_AT, CLUB_AT, lidDesignAt, lidTurnAt, lidRoll, rareFor, drawLid, sizedSvg, lidWrinkles, lidNormals } from '../js/kcup-lid.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/* a 2D context that takes any call and keeps what was asked of it */
const recorder = () => {
  const calls = [], state = {};
  const ctx = new Proxy({}, {
    get: (_, k) => k === 'calls' ? calls : k === 'measureText' ? (s) => ({ width: [...s].length * 10 }) : (k === 'createConicGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} })
      : k in state ? state[k] : (...a) => { calls.push([k, ...a]); },
    set: (_, k, v) => { state[k] = v; calls.push(['set ' + String(k), v]); return true; },
  });
  return ctx;
};
const ALL = [...LID_DESIGNS, LID_THROWBACK, ...LID_RARE, LID_CLUB];
const logos = Object.fromEntries(Object.keys(LID_LOGOS).map((k) => [k, { width: 400, height: 200, key: k }]));

test('the designs: Joey\'s two blends by name, each with a logo file that is in the repo, and words that fit the lid', () => {
  assert.deepEqual(LID_DESIGNS.map((d) => d.name), ['Jerrari Medium Roast', 'MODULITH Mocha', 'Hot Makes Live Roast', 'QuickLock Quick Brew', 'Layer Line Latte', 'First Layer Dark Roast']);
  // Joey's second pass, 2026-12-08: the rims and words he asked for, and the ones he asked to keep
  const by = (id) => ALL.find((d) => d.id === id);
  assert.equal(by('quickbrew').top[0], 'FRESHLY CLICKED INTO PLACE');
  assert.equal(by('spaghetti').bottom[0], 'TASTING NOTES: PLA'); assert.ok(by('spaghetti').tangle, 'a tangle of filament under the name');
  assert.equal(by('hotmakes').bottom[0], '#HOTMAKES', 'the hashtag is back (Joey: \"lets add #hotmakes back\")'); assert.ok(by('hotmakes').text[0][3] >= 38, 'LIVE ROAST large enough to read at Planner size');
  assert.deepEqual([by('latte').top[0], by('dark').top[0], by('mocha').bottom[0]], ['SMOOTH · 0.2 MM', 'BOLD · STICKS TO THE BED', 'SINGLE SERVE · 1W'], 'kept exactly as drawn');
  assert.notEqual(by('club').foil.toLowerCase(), by('founder').foil.toLowerCase(), 'gold stays the Founder\'s');
  assert.equal(new Set(ALL.map((d) => d.id)).size, ALL.length, 'every id once');
  for (const d of ALL) {
    assert.ok(d.logo && LID_LOGOS[d.logo[0]], d.id + ': its logo is one of the files');
    assert.match(d.foil, /^#[0-9a-f]{6}$/i);
    for (const arc of [d.top, d.bottom]) if (arc) assert.ok(arc[0].length <= 26, `${d.id}: "${arc[0]}" is short enough to go round the lid`);
  }
  for (const [key, url] of Object.entries(LID_LOGOS)) assert.ok(existsSync(join(root, url)), `${key}: ${url} exists`);
  assert.equal(LID_THROWBACK.logo[0], 'gen2'); assert.match(LID_LOGOS.gen2, /gen2-logo/);
  assert.ok(!(LID_THROWBACK.text || []).length, 'the throwback is the logo and its two arcs, no line under it (Joey: remove "Before it was Modulith")');
  // Hot Makes wears the show's logo on the show's blue; the file is outlines only, with nothing of the Illustrator file's own data
  const hm = LID_DESIGNS.find((d) => d.id === 'hotmakes'), hmSvg = readFileSync(join(root, LID_LOGOS.hotmakes), 'utf8');
  assert.equal(hm.logo[0], 'hotmakes'); assert.equal(hm.foil, '#0094d9');
  assert.ok(!/0094d9/i.test(hmSvg), 'no blue square behind the logo: the foil is the blue');
  assert.ok(!/xmp|metadata|creator|<text|font/i.test(hmSvg), 'paths only');
  assert.ok(LID_FONTS.length && LID_FONTS.every((f) => /Archivo|Plex Mono/.test(f)), 'the planner\'s own fonts');
});

test('every lid draws: foil, its logo straight onto the foil (no plate behind it), and its words', () => {
  for (const d of ALL) {
    const c = recorder(); drawLid(c, d, logos);
    const calls = c.calls, names = calls.map((x) => x[0]);
    assert.ok(names.includes('clip') && names.includes('fillRect'), d.id + ': the foil disc');
    const im = calls.filter((x) => x[0] === 'drawImage');
    const words = calls.filter((x) => x[0] === 'fillText').map((x) => x[1]).join('');
    for (const arc of [d.top, d.bottom]) if (arc) assert.ok(words.includes([...arc[0]].join('')), d.id + ': ' + arc[0]);
    for (const t of d.text || []) assert.ok(calls.some((x) => x[0] === 'fillText' && x[1] === t[0]), d.id + ': ' + t[0]);
    assert.equal(im.length, 1, d.id + ': one logo'); assert.equal(im[0][1].key, d.logo[0]);
    // the logo keeps its proportions and fits its box, centred on the lid
    const [, , x, y, w, h] = im[0];
    assert.ok(Math.abs(w / h - 2) < 1e-9 && w <= d.logo[3] + 1e-9 && h <= d.logo[4] + 1e-9, d.id + ': fitted');
    assert.ok(Math.abs(x + w / 2 - (LID_SIZE / 2 + d.logo[1])) < 1e-9 && Math.abs(y + h / 2 - (LID_SIZE / 2 + d.logo[2])) < 1e-9, d.id + ': centred');
    // nothing is filled between the foil and the logo: Joey, "we should have the logos without the white behind them"
    const at = calls.indexOf(im[0]), foilEnd = calls.map((x) => x[0]).lastIndexOf('restore', at);
    assert.ok(!calls.slice(foilEnd, at).some((x) => /^(fill|fillRect|roundRect|rect)$/.test(x[0])), d.id + ': no plate behind the logo');
  }
  // the tangle is drawn (strokes inside its own save/restore), under the name
  { const c = recorder(); drawLid(c, LID_RARE.find((d) => d.id === 'spaghetti'), logos); assert.ok(c.calls.filter((x) => x[0] === 'stroke').length >= 6 && c.calls.filter((x) => x[0] === 'lineTo').length > 600, 'three strands, each drawn twice'); }
  // a logo that did not load is left out, and the lid still draws
  const c = recorder(); drawLid(c, LID_DESIGNS[0], {});
  assert.ok(!c.calls.some((x) => x[0] === 'drawImage') && c.calls.some((x) => x[0] === 'fillText'));
  // a context with no conic gradient (an older Safari) still gets its lid
  const old = recorder(), plain = new Proxy(old, { get: (t, k) => k === 'createConicGradient' ? undefined : t[k], set: (t, k, v) => { t[k] = v; return true; } });
  drawLid(plain, LID_DESIGNS[1], logos);
  assert.ok(old.calls.some((x) => x[0] === 'drawImage'));
});

test('the throwback is on one cup only, the 7th drawn, and the blends take turns on the rest', () => {
  const ids = Array.from({ length: 40 }, (_, k) => lidDesignAt(k).id);
  assert.equal(ids.filter((id) => id === 'gen2').length, 1); assert.equal(ids[THROWBACK_AT], 'gen2'); assert.equal(THROWBACK_AT, 6);
  assert.ok(!ids.slice(0, 5).includes('gen2'), 'a 2W insert alone, five cups, has none');
  assert.deepEqual(ids.slice(0, 9), ['jerrari', 'mocha', 'hotmakes', 'quickbrew', 'latte', 'dark', 'gen2', 'jerrari', 'mocha'], 'nine cups: the turn carries on past the throwback');
  const turns = Array.from({ length: 9 }, (_, k) => lidTurnAt(k));
  assert.ok(turns.every((t) => t >= 0 && t < 360) && new Set(turns).size === 9, 'each cup sits at its own turn');
});

test('a rare lid is a build\'s own: the same id always gives the same lid, about one build in its odds, on the 3rd cup', () => {
  assert.equal(lidRoll(''), null); assert.equal(lidRoll(null), null); assert.equal(rareFor(undefined), null, 'a build without an id has none');
  assert.equal(lidRoll('abc12345'), lidRoll('abc12345')); assert.ok(lidRoll('abc12345') >= 0 && lidRoll('abc12345') < 1);
  // the shares, over ids shaped like the planner's own (lowercase letters and digits)
  const N = 200000, hits = {};
  for (let i = 0; i < N; i++) { const r = rareFor('b' + i.toString(36)); if (r) hits[r.id] = (hits[r.id] || 0) + 1; }
  for (const d of LID_RARE) { const one = N / hits[d.id]; assert.ok(one > d.odds * 0.8 && one < d.odds * 1.25, `${d.id}: one build in ${one.toFixed(1)}, meant ${d.odds}`); }
  // a build with one wears it on the cup at RARE_AT and nowhere else; the throwback keeps its place
  let seed = null; for (let i = 0; !seed; i++) if (rareFor('demo' + i)?.id === 'founder') seed = 'demo' + i;
  const ids = Array.from({ length: 12 }, (_, k) => lidDesignAt(k, seed).id);
  assert.equal(ids[RARE_AT], 'founder'); assert.equal(ids.filter((id) => id === 'founder').length, 1); assert.equal(ids[THROWBACK_AT], 'gen2');
  assert.ok(RARE_AT < 3, 'every insert shows at least three cups (generate.js cupSpots), so every build with cups has this one');
  // the rare lids are mutually exclusive: no id is in two stretches, and the turn passes over the rare cup without losing a blend
  for (let i = 0; i < 20000; i++) { const id = 'x' + i, r = rareFor(id); if (r) assert.equal(LID_RARE.filter((d) => rareFor(id) === d).length, 1); }
  assert.deepEqual(Array.from({ length: 9 }, (_, k) => lidDesignAt(k, seed).id), ['jerrari', 'mocha', 'founder', 'hotmakes', 'quickbrew', 'latte', 'gen2', 'dark', 'jerrari']);
  // the Club's nod has a cup of its own, so it sits beside a rare lid; it is there only when the stage says the build wears a Club design
  assert.notEqual(CLUB_AT, RARE_AT); assert.notEqual(CLUB_AT, THROWBACK_AT);
  assert.deepEqual(Array.from({ length: 9 }, (_, k) => lidDesignAt(k, seed, { club: true }).id), ['jerrari', 'mocha', 'founder', 'hotmakes', 'club', 'quickbrew', 'gen2', 'latte', 'dark']);
  assert.ok(!Array.from({ length: 30 }, (_, k) => lidDesignAt(k, seed).id).includes('club'));
  // and a build without one is the plain turn
  let plain = null; for (let i = 0; !plain; i++) if (!rareFor('plain' + i)) plain = 'plain' + i;
  assert.deepEqual(Array.from({ length: 9 }, (_, k) => lidDesignAt(k, plain).id), Array.from({ length: 9 }, (_, k) => lidDesignAt(k).id));
  assert.match(LID_RARE.find((d) => d.id === 'founder').bottom[0], /2019/, 'the About page\'s own year: "I started the first version in 2019"');
});

test('the foil: a bare silver band round the print, and soft wrinkles that are the same on every machine', () => {
  // the band: the whole disc is filled silver first, then the print's colour inside it, 30 px short of the edge (Joey's photo of a real cup)
  const c = recorder(); drawLid(c, LID_DESIGNS[1], logos);
  const fills = c.calls.filter((x) => x[0] === 'set fillStyle').map((x) => x[1]);
  assert.deepEqual(fills.slice(0, 2), ['#d4d7dc', LID_DESIGNS[1].foil], 'silver, then the blend\'s colour');
  const arcs = c.calls.filter((x) => x[0] === 'arc').map((x) => x[3]);
  assert.deepEqual(arcs.slice(0, 2), [LID_SIZE / 2, LID_SIZE / 2 - 30], 'the print stops 30 px inside the rim');
  // the wrinkles: seeded, bounded, flat outside the lid, and gentle enough to leave the logo readable
  const N = 128, h = lidWrinkles(N), again = lidWrinkles(N), other = lidWrinkles(N, 99);
  assert.deepEqual(Array.from(h.slice(0, 4000)), Array.from(again.slice(0, 4000)), 'the same seed draws the same foil');
  assert.ok(Array.from(h).some((v, i) => v !== other[i]), 'another seed draws another');
  assert.equal(h[0], 0, 'nothing outside the lid\'s circle'); assert.ok(Math.max(...h) < 1 && Math.min(...h) > -1, 'heights stay within a unit');
  const n = lidNormals(h, N); assert.equal(n.length, N * N * 4);
  assert.deepEqual(Array.from(n.slice(0, 4)), [128, 128, 255, 255], 'flat where there is no lid');
  let steep = 0, lit = 0; for (let i = 0; i < n.length; i += 4) { if (n[i + 2] < 200) steep++; if (n[i] !== 128 || n[i + 1] !== 128) lit++; }
  assert.ok(lit > N * N * 0.5, 'most of the lid is not flat'); assert.ok(steep < N * N * 0.03, `and almost none of it is steep (${steep} texels)`);
});

test('an SVG with only a viewBox gets a width and a height, so every browser draws it onto a canvas', () => {
  for (const [key, url] of Object.entries(LID_LOGOS)) {
    const src = readFileSync(join(root, url), 'utf8'), out = sizedSvg(src), tag = /<svg\b[^>]*>/i.exec(out)[0];
    const w = +/\swidth="([\d.]+)"/.exec(tag)?.[1], h = +/\sheight="([\d.]+)"/.exec(tag)?.[1], vb = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(tag);
    assert.ok(w > 0 && h > 0, `${key}: sized (${w} x ${h})`);
    if (vb) assert.ok(Math.abs(w / h - vb[1] / vb[2]) < 1e-6, key + ': the viewBox\'s proportions');
    assert.equal(sizedSvg(out), out, key + ': sizing twice changes nothing');
  }
  assert.equal(sizedSvg('<svg width="10" height="5" viewBox="0 0 10 5"></svg>'), '<svg width="10" height="5" viewBox="0 0 10 5"></svg>');
  assert.equal(sizedSvg('<p>not an svg</p>'), '<p>not an svg</p>');
});

test('the stage wires it: main.js imports the module, pins each lid\'s material, and the deploy stamps the import', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8'), yml = readFileSync(join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
  assert.match(main, /from '\.\/kcup-lid\.js'/);
  assert.match(main, /attachChipFills\(\);\s*attachCupLids\(\);/, 'lids go on at every mount, after the instances exist');
  assert.match(main, /pinChipMaterial\(lid\)/, 'or the stage\'s per-part painting would paint the lid the cup\'s colour');
  // the metal setting is declared beside the quality tier, which is read at boot, and applied whenever the tier changes
  assert.ok(main.indexOf('const cupLidMats') > 0 && main.indexOf('const cupLidMats') < main.indexOf('function applyQuality('), 'declared before applyQuality can run');
  assert.match(main, /scene\.environment = sceneEnv\(\);\s*tuneCupLids\(\);/);
  assert.match(yml, /'\.\/kcup-lid\.js\?v=\$V'/, 'a new import edge needs its stamping line, else the deploy stops at the module-graph guard');
});
