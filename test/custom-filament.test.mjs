/* A filament of the visitor's own (js/colors/custom-filament.js): the block's cleaner, the catalog winning, the finish
   and material it resolves to, the flake's tint, and that every cleaner that can import it keeps the block the same way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanCustom, customOf, carryCustom, entryOf, finishOf, materialOf, finishKey, sameFilament, flakeRgb, flakeTint, flakeCss, isCatalogLabel, CUSTOM_MATERIALS } from '../js/colors/custom-filament.js';
import { cleanFilament, cleanSpool, cleanLook, cleanLabelPalette } from '../js/rules/schema.js';
import { cleanDefaults, spoolFor } from '../js/label-palette.js';
import { partMaterialSpec } from '../js/part-material.js';
import { glitterTintOf } from '../js/glitter.js';
import { finishClass, glitterClass, swatchStyle } from '../js/colors/swatch.js';
import { stripPalette } from '../js/chevron-mix.js';
import { FILAMENT_DB } from '../js/filament-db.js';

const pageOf = (label) => FILAMENT_DB.flatMap((b) => b.colors).find((c) => c.label === label).url;

const SILK = { v: 1, material: 'PLA', sheen: 'silk' };
const GOLD = { v: 1, material: 'PETG', sheen: 'none', flake: 'gold' };
const BOTH = { v: 1, material: 'PLA', sheen: 'silk', flake: '#3366CC' };

test('cleanCustom keeps a good block and nothing beside its three fields', () => {
  assert.deepEqual(cleanCustom(SILK), SILK);
  assert.deepEqual(cleanCustom(GOLD), GOLD);
  assert.deepEqual(cleanCustom({ ...BOTH, extra: 1, url: 'javascript:1' }), { v: 1, material: 'PLA', sheen: 'silk', flake: '#3366cc' }, 'a free flake is lower-cased; extras go');
  for (const m of CUSTOM_MATERIALS) assert.equal(cleanCustom({ v: 1, material: m }).material, m);
});

test('cleanCustom: partial input takes the defaults, a bad flake drops the flake alone, anything else is no block', () => {
  assert.deepEqual(cleanCustom({ v: 1 }), { v: 1, material: 'PLA', sheen: 'none' });
  assert.deepEqual(cleanCustom({ v: 1, material: 'Nylon', sheen: 'matte' }), { v: 1, material: 'PLA', sheen: 'none' });
  for (const flake of ['#12', 'red', '#12345g', 'url(x)', 7, null, {}, ['gold']]) assert.equal('flake' in cleanCustom({ v: 1, flake }), false, `flake ${JSON.stringify(flake)} kept`);
  for (const bad of [null, undefined, 'silk', 7, [], [SILK], { v: 2, sheen: 'silk' }, { sheen: 'silk' }, { v: '1' }]) assert.equal(cleanCustom(bad), null, `${JSON.stringify(bad)} made a block`);
});

test('cleanCustom reads own properties only: a crafted prototype says nothing', () => {
  const viaProto = Object.create({ v: 1, sheen: 'silk', flake: 'gold' });
  assert.equal(cleanCustom(viaProto), null);
  const parsed = JSON.parse('{"v":1,"__proto__":{"sheen":"silk"},"material":"TPU"}');
  assert.deepEqual(cleanCustom(parsed), { v: 1, material: 'TPU', sheen: 'none' });
  assert.equal(Object.getPrototypeOf(cleanCustom(parsed)), Object.prototype);
});

test('the catalog wins: a catalog label never keeps a block, whatever its case', () => {
  assert.equal(isCatalogLabel('Panchroma Silk Gold'), true);
  assert.equal(isCatalogLabel('  panchroma silk gold '), true);
  assert.equal(isCatalogLabel('Sunlu Silk Copper'), false);
  assert.equal(customOf({ name: 'Panchroma Silk Gold', hex: '#c9a227', custom: GOLD }), null);
  assert.equal(customOf({ name: 'panchroma silk gold', hex: '#c9a227', custom: GOLD }), null);
  assert.deepEqual(customOf({ name: 'Sunlu Silk Copper', hex: '#b8733a', custom: SILK }), SILK);
  assert.deepEqual(finishOf({ name: 'Panchroma Silk Gold', custom: GOLD }), { silk: true, glitter: false, flake: null }, 'the catalog\'s silk, not the block\'s glitter');
  assert.equal(materialOf({ name: 'Elegoo PLA Black', custom: { v: 1, material: 'TPU' } }), null);
});

test('finishOf: the block\'s two fields are independent, and a plain entry or a bare name is the catalog\'s or nothing', () => {
  assert.deepEqual(finishOf({ name: 'Mine', custom: SILK }), { silk: true, glitter: false, flake: null });
  assert.deepEqual(finishOf({ name: 'Mine', custom: GOLD }), { silk: false, glitter: true, flake: 'gold' });
  assert.deepEqual(finishOf({ name: 'Mine', custom: BOTH }), { silk: true, glitter: true, flake: '#3366cc' });
  assert.deepEqual(finishOf({ name: 'My Silk Thing', hex: '#111111' }), { silk: false, glitter: false, flake: null }, 'a word in a name is not a finish on the model');
  assert.deepEqual(finishOf('Prusament Galaxy Green'), { silk: false, glitter: true, flake: null });
  for (const none of [null, undefined, '', {}, { name: '' }]) assert.deepEqual(finishOf(none), { silk: false, glitter: false, flake: null });
});

test('entryOf and carryCustom: a filament of the visitor\'s own keeps its block and carries no link', () => {
  assert.deepEqual(entryOf({ name: 'Mine', hex: '#102030', url: 'https://x.example/a', custom: SILK, id: 'abc' }), { name: 'Mine', hex: '#102030', custom: SILK });
  assert.deepEqual(entryOf({ name: 'Elegoo PLA Black', hex: '#414242', url: 'https://x.example/a', custom: SILK }), { name: 'Elegoo PLA Black', hex: '#414242', url: pageOf('Elegoo PLA Black') });
  assert.deepEqual(entryOf({ name: 'Plain', hex: '#102030', url: 'javascript:alert(1)' }), { name: 'Plain', hex: '#102030' });
  assert.deepEqual(carryCustom({ name: 'Mine', hex: '#102030' }, { custom: { v: 3 } }), { name: 'Mine', hex: '#102030' });
});

/* A build link, a look and a scheme can come from anybody. One that named its own page under a real filament's name put a stranger's address
   behind the Buy button of the Parts list and the picker (found 2026-12-25). */
test('a filament\'s shop page is the catalog\'s for its name, never the one a link brings', () => {
  const evil = 'https://evil.example/shop';
  const lookOf = (f) => cleanLook({ v: 1, on: true, colors: { Case: f }, over: { 3: { Drawer: f } } });
  const cleaners = { entryOf, cleanFilament, look: (f) => lookOf(f).colors.Case, 'a unit\'s own look': (f) => lookOf(f).over[3].Drawer };
  for (const [who, clean] of Object.entries(cleaners)) {
    for (const b of FILAMENT_DB) for (const c of b.colors) assert.equal(clean({ name: c.label, hex: c.hex, url: evil }).url, c.url, `${who}: ${c.label}`);
    for (const name of [' elegoo pla black', 'ELEGOO PLA BLACK ']) assert.equal(clean({ name, hex: '#414242', url: evil }).url, pageOf('Elegoo PLA Black'), `${who}: ${name}`);
    for (const name of ['Elegoo PLA Black\u200b', 'Elegoo  PLA Black', 'My own', '', 'constructor', '__proto__']) assert.equal('url' in clean({ name, hex: '#414242', url: evil }), false, `${who}: ${JSON.stringify(name)}`);
    assert.equal('url' in clean({ name: 'Elegoo PLA Black', hex: '#414242' }), false, `${who}: no link stays no link`);
    assert.equal('url' in clean({ name: 'Elegoo PLA Black', hex: '#414242', url: 7 }), false, `${who}: a link is a string`);
  }
  // the stage's own cleaner is in main.js, which needs a browser: it goes the same way, and so does a colors file of the old studio
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const body = (name) => main.slice(main.indexOf(`\nfunction ${name}(`)).match(/^\n[^]*?\n}\n/)[0];
  assert.match(body('cleanPalette'), /= shopLink\(\{ name: [^}]+\}, v\);/);
  assert.doesNotMatch(body('cleanPalette'), /\.url = /);
  assert.match(body('loadPresetFile'), /customColors = tpuFeet\(cleanPalette\(d\.colors\)\);/);
});

test('every cleaner keeps the same block: the look, a stripe\'s spool, the label palette and the label defaults', () => {
  for (const custom of [SILK, GOLD, BOTH]) {
    const want = cleanCustom(custom);
    const f = { name: 'Mine', hex: '#102030', url: 'https://x.example/a', custom };
    assert.deepEqual(cleanFilament(f), { name: 'Mine', hex: '#102030', custom: want });
    assert.deepEqual(cleanSpool(f), { name: 'Mine', hex: '#102030', custom: want });
    assert.deepEqual(cleanDefaults({ v: 1, body: f, spools: { red: f } }), { v: 1, spools: { red: { name: 'Mine', hex: '#102030', custom: want } }, body: { name: 'Mine', hex: '#102030', custom: want } });
    const look = cleanLook({ v: 1, on: true, colors: { Body: f }, over: { 3: { 'Faceplate:FACE': f } } });
    assert.deepEqual(look.colors.Body.custom, want);
    assert.deepEqual(look.over[3]['Faceplate:FACE'].custom, want);
    const pal = cleanLabelPalette({ v: 1, spools: { red: f } });
    assert.deepEqual(pal.spools.red.custom, want);
    assert.deepEqual(spoolFor(pal, 'red').custom, want, 'the spool a stripe wears carries the block to the stage');
  }
  // and each drops a bad block or a catalog label's, leaving the entry as it is today
  const bad = { name: 'Mine', hex: '#102030', custom: { v: 9, sheen: 'silk' } }, cat = { name: 'Panchroma Silk Gold', hex: '#c9a227', custom: GOLD };
  for (const clean of [cleanFilament, cleanSpool]) { assert.equal('custom' in clean(bad), false); assert.equal('custom' in clean(cat), false); }
  assert.equal('custom' in cleanDefaults({ v: 1, body: bad }).body, false);
  assert.equal('custom' in spoolFor(cleanLabelPalette({ v: 1, spools: { red: { name: 'Plain', hex: '#102030' } } }), 'red'), false);
});

test('the block survives a JSON round trip through the look, as a share link carries it', () => {
  const look = { v: 1, on: true, colors: { Body: { name: 'Galaxy Night', hex: '#1b1d2a', custom: GOLD } }, over: {} };
  assert.deepEqual(cleanLook(JSON.parse(JSON.stringify(cleanLook(look)))), cleanLook(look));
});

test('the model\'s spec: silk, glitter, and both together; with no finish handed over a label is read as before', () => {
  const base = partMaterialSpec('Body');
  const silk = partMaterialSpec('Body', { label: 'Mine', finish: { silk: true, glitter: false } });
  assert.equal(silk.silk, 'approx'); assert.equal(silk.glitter, undefined);
  const glit = partMaterialSpec('Body', { label: 'Mine', finish: { silk: false, glitter: true } });
  assert.equal(glit.glitter, 'approx'); assert.equal(glit.silk, undefined); assert.equal(glit.roughness, base.roughness);
  const both = partMaterialSpec('Body', { label: 'Mine', finish: { silk: true, glitter: true } });
  assert.equal(both.silk, 'approx'); assert.equal(both.glitter, 'approx'); assert.equal(both.roughness, silk.roughness);
  assert.deepEqual(partMaterialSpec('Body', { label: 'Mine', finish: { silk: false, glitter: false } }), base);
  assert.deepEqual(partMaterialSpec('Body', { label: 'Panchroma Silk Gold' }), partMaterialSpec('Body', { label: 'Panchroma Silk Gold', finish: finishOf('Panchroma Silk Gold') }));
  assert.deepEqual(partMaterialSpec('Body', { label: 'Prusament Galaxy Green' }), partMaterialSpec('Body', { label: 'Prusament Galaxy Green', finish: finishOf('Prusament Galaxy Green') }));
  assert.deepEqual(partMaterialSpec('Body', { label: 'Elegoo PLA Black' }), partMaterialSpec('Body', { label: 'Elegoo PLA Black', finish: finishOf('Elegoo PLA Black') }));
});

test('the flake\'s tint: white is the common one, gold shares Galaxy Green\'s program, a free color is normalised and in steps of 1/8', () => {
  assert.equal(flakeTint('silver'), null, 'silver is the common near-white: the catalog\'s own glitter program, nothing new compiled');
  assert.equal(flakeTint('white'), null);
  assert.equal(flakeTint(null), null);
  assert.equal(flakeTint('gold'), glitterTintOf('Prusament Galaxy Green'));
  assert.deepEqual(flakeRgb('#ff0000'), [1, 0, 0]);
  assert.deepEqual(flakeRgb('#000000'), [0.125, 0.125, 0.125]);
  assert.deepEqual(flakeRgb('#050505'), [0.125, 0.125, 0.125], 'near-black cannot be normalised');
  assert.equal(flakeTint('#3366cc'), flakeTint('#3467cd'), 'two near-equal picks share one program');
  const seen = new Set();
  for (let r = 0; r < 256; r += 5) for (let g = 0; g < 256; g += 5) for (let b = 0; b < 256; b += 5) {
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    const t = flakeRgb(hex);
    for (const v of t) { assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${hex} gave ${t}`); assert.equal(v * 8, Math.round(v * 8), `${hex} is off the 1/8 grid`); }
    seen.add(flakeTint(hex));
  }
  assert.ok(seen.size <= 9 * 9 * 3, `the free color made ${seen.size} programs`);
  assert.equal(flakeCss('gold'), '#ffd27a'); assert.equal(flakeCss('silver'), '#eef1f7'); assert.equal(flakeCss('#3366cc'), '#3366cc'); assert.equal(flakeCss(null), null); assert.equal(flakeCss('red;x'), null);
});

test('finishKey and sameFilament tell two filaments of one name apart', () => {
  const a = { name: 'Galaxy Night', hex: '#1B1D2A', custom: GOLD }, b = { name: 'Galaxy Night', hex: '#1b1d2a', custom: { ...GOLD } };
  assert.equal(sameFilament(a, b), true);
  assert.equal(sameFilament(a, { ...b, custom: SILK }), false);
  assert.equal(sameFilament(a, { ...b, hex: '#000000' }), false);
  assert.equal(sameFilament(a, { name: 'Galaxy Night', hex: '#1b1d2a' }), false);
  assert.equal(finishKey({ name: 'x', custom: SILK }), 's');
  assert.equal(finishKey({ name: 'x', custom: GOLD }), 'ggold');
  assert.equal(finishKey({ name: 'x', custom: BOTH }), 'sg#3366cc');
  assert.equal(finishKey({ name: 'x' }), ''); assert.equal(finishKey({ name: 'Panchroma Silk Gold', custom: GOLD }), '');
});

test('the swatch reads the same finish as the model: an entry\'s own block, the catalog for a name, the word rule only for a plain entry', () => {
  assert.equal(finishClass('Panchroma Silk Gold'), '.silk');
  assert.equal(finishClass('Prusament Galaxy Green'), '.glitter.warm');
  assert.equal(finishClass('Some Silk Thing'), '.silk', 'an old shared palette\'s name keeps the word rule');
  assert.equal(finishClass({ name: 'Mine', custom: SILK }), '.silk');
  // one of the visitor's own draws its specks in ITS flake color: the tinted tile, with --flake in its style
  assert.equal(finishClass({ name: 'Mine', custom: GOLD }), '.glitter.tint');
  assert.equal(finishClass({ name: 'Mine', custom: { v: 1, flake: 'silver' } }), '.glitter.tint');
  assert.equal(finishClass({ name: 'Mine', custom: { v: 1, flake: 'white' } }), '.glitter.tint');
  assert.equal(finishClass({ name: 'Mine', custom: BOTH }), '.glitter.tint', 'silk with flakes shows the specks');
  assert.equal(finishClass('Prusament Galaxy Black'), '.glitter', 'the catalog keeps its drawn tiles');
  assert.equal(finishClass({ name: 'My Silk Copy', custom: { v: 1, material: 'PLA', sheen: 'none' } }), '', 'an entry with its own block says what it is');
  assert.equal(finishClass({ label: 'Panchroma Silk Gold' }), '.silk');
  assert.equal(glitterClass({ name: 'Mine', custom: SILK }), '');
  assert.equal(swatchStyle({ name: 'Mine', custom: SILK }, '#102030'), 'background:#102030');
  assert.match(swatchStyle({ name: 'Mine', custom: GOLD }, '#102030'), /^background:#102030;--gx:\d+px;--gy:\d+px;--flake:#ffd27a$/);
  assert.match(swatchStyle({ name: 'Mine', custom: BOTH }, '#102030'), /;--flake:#3366cc$/, 'a free flake color, as cleaned');
  assert.match(swatchStyle('Prusament Galaxy Green', '#426639'), /^background:#426639;--gx:\d+px;--gy:\d+px$/, 'a catalog glitter carries no --flake');
  assert.doesNotMatch(swatchStyle({ name: 'Mine', custom: { v: 1, flake: 'red;background:url(x)' } }, '#102030'), /flake|url/, 'a bad flake is no flake at all');
  for (const none of [null, undefined, '']) assert.equal(finishClass(none), '');
});

test('a Chevron strip palette hands each color\'s entry on, so a strip can wear its own finish', () => {
  const mine = { name: 'Mine', hex: '#102030', custom: SILK }, plain = { name: 'Elegoo PLA Black', hex: '#414242' };
  const p = stripPalette([mine, plain, mine]);
  assert.equal(p.k, 2);
  assert.deepEqual(p.fils, [mine, plain]);
  assert.deepEqual(p.names, ['Mine', 'Elegoo PLA Black']);
  assert.deepEqual(stripPalette([null, plain], { hex: '#888888' }).fils, [{ hex: '#888888' }, plain]);
});

test('Silver and White are one: "white" is read as silver wherever it arrives, and the words on offer are Silver and Gold', async () => {
  const { FLAKE_WORDS } = await import('../js/colors/custom-filament.js');
  assert.deepEqual([...FLAKE_WORDS], ['silver', 'gold']);
  assert.deepEqual(cleanCustom({ v: 1, flake: 'white' }), { v: 1, material: 'PLA', sheen: 'none', flake: 'silver' });
  assert.deepEqual(cleanCustom({ v: 1, flake: 'silver' }), { v: 1, material: 'PLA', sheen: 'none', flake: 'silver' });
  // a link or a file from the first day, and a saved stripe spool: every cleaner gives silver
  const old = { name: 'Frost', hex: '#102030', custom: { v: 1, material: 'PLA', sheen: 'none', flake: 'white' } };
  assert.equal(cleanFilament(old).custom.flake, 'silver');
  assert.equal(cleanSpool(old).custom.flake, 'silver');
  assert.equal(cleanDefaults({ v: 1, body: old }).body.custom.flake, 'silver');
  assert.deepEqual(finishOf(old), { silk: false, glitter: true, flake: 'silver' });
  assert.equal(sameFilament(old, { ...old, custom: { ...old.custom, flake: 'silver' } }), true, 'the two spellings are one filament');
  assert.equal(finishKey(old), 'gsilver');
  // the names of built-in properties are not flake words
  for (const bad of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.equal('flake' in cleanCustom({ v: 1, flake: bad }), false, bad);
});
