/* THE MATERIAL FILTER (js/colors/materials.js, 2026-10-23): the pure half of the picker's material chips. The rule the
   picker applies is stated here against the real catalogue: a line's material from its name, a colour's own where the
   line sells two, the chips a region's lines offer, and the narrowing a chip does (brand groups stay, empty ones go). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILAMENT_DB } from '../js/filament-db.js';
import { MATERIALS, lineMaterials, wordMaterial, colorMaterial, materialsIn, filterByMaterial, labelMaterials, lineType, brandRows, brandChips, PINNED_BRAND } from '../js/colors/materials.js';

const isTpu = (b) => /TPU/.test(b.line);
const CASE = FILAMENT_DB.filter((b) => !isTpu(b));   // what every picker but the feet's offers (colors.js: TPU for the feet alone)
const FEET = FILAMENT_DB.filter(isTpu);

test('a line’s materials come from its name: TPU alone, ABS alone, else PLA and/or PETG in the tags’ order', () => {
  assert.deepEqual(lineMaterials('Panchroma™ PLA'), ['PLA']);
  assert.deepEqual(lineMaterials('Panchroma™ Silk PLA'), ['PLA'], 'silk is a finish, not a material');
  assert.deepEqual(lineMaterials('PETG'), ['PETG']);
  assert.deepEqual(lineMaterials('PLA / PETG'), ['PLA', 'PETG']);
  assert.deepEqual(lineMaterials('PolyFlex™ TPU95'), ['TPU']);
  assert.deepEqual(lineMaterials('Burnt Titanium PLA'), ['PLA']);
  assert.deepEqual(lineMaterials('ABS Pro'), ['ABS']);   // 2026-12-22
  assert.deepEqual(lineMaterials('ABS Max'), ['ABS']);
  assert.deepEqual(lineMaterials('ASA'), [], 'a material the tags do not know is no material');
  assert.deepEqual(MATERIALS, ['PLA', 'PETG', 'ABS', 'TPU']);
});

test('a colour’s own words name its material as a whole word, or nothing: a palette can name a filament the catalogue lacks', () => {
  assert.equal(wordMaterial('PETG Blue'), 'PETG');
  assert.equal(wordMaterial('Elegoo PLA Black'), 'PLA');
  assert.equal(wordMaterial('Polymaker PolyFlex TPU95 Black'), null, 'TPU95 is not the word TPU: the catalogue, not the words, places the TPU lines');
  assert.equal(wordMaterial('Sunset Orange'), null);
  assert.equal(wordMaterial('PLATINUM'), null, 'a word that merely starts with PLA is not PLA');
  assert.equal(wordMaterial('petg Blue'), 'PETG', 'any case');
  assert.equal(wordMaterial('ABS Blue'), 'ABS');
  assert.equal(wordMaterial('Absolute Black'), null, 'a word that merely starts with ABS is not ABS');
  assert.equal(wordMaterial('Platinum grey'), null);
  assert.equal(wordMaterial('PLA/PETG Black'), 'PLA', 'a slash separates words; the first known material wins');
  assert.equal(wordMaterial('TPU Black', ['PLA', 'PETG']), null, 'only among the materials asked for');
  assert.equal(wordMaterial(''), null);
  assert.equal(wordMaterial(null), null);
});

test('a colour’s material: the line’s one, or its own name’s where the line sells two', () => {
  assert.equal(colorMaterial('Panchroma™ PLA', { name: 'Black', label: 'Panchroma Black' }), 'PLA');
  assert.equal(colorMaterial('PolyFlex™ TPU90', { name: 'PolyFlex TPU90 Grey' }), 'TPU');
  assert.equal(colorMaterial('PLA / PETG', { name: 'PETG Black', label: 'Elegoo PETG Black' }), 'PETG');
  assert.equal(colorMaterial('PLA / PETG', { name: 'PLA Grey', label: 'Elegoo PLA Grey' }), 'PLA');
  assert.equal(colorMaterial('PLA / PETG', { label: 'Elegoo PETG Black' }), 'PETG', 'the label serves when the name is missing');
  assert.equal(colorMaterial('PLA / PETG', { name: 'Black' }), null, 'a colour naming neither says nothing');
  assert.equal(colorMaterial('PLA / PETG', { name: 'PLATINUM' }), null, 'a word that merely starts with PLA is not PLA');
  assert.equal(colorMaterial('ABS Pro', { name: 'ABS Pro Black' }), 'ABS');
  assert.equal(colorMaterial('ASA', { name: 'Black' }), null);
});

test('the real catalogue: every colour has a material, the Elegoo line’s by colour', () => {
  for (const b of FILAMENT_DB) for (const c of b.colors) assert.ok(MATERIALS.includes(colorMaterial(b.line, c)), `${b.line} ${c.label}: ${colorMaterial(b.line, c)}`);
  const elegoo = FILAMENT_DB.find((b) => b.brand === 'Elegoo');
  assert.deepEqual(elegoo.colors.map((c) => [c.label, colorMaterial(elegoo.line, c)]), [['Elegoo PETG Black', 'PETG'], ['Elegoo PLA Black', 'PLA'], ['Elegoo PLA Grey', 'PLA'], ['Elegoo PLA Pink', 'PLA'], ['Elegoo PLA Sky Blue', 'PLA']]);   // two measured PLA, 2026-12-07
});

test('the chips a region offers: PLA, PETG and ABS for a case, TPU alone for the feet (no row there), none for nothing', () => {
  assert.deepEqual(materialsIn(CASE), ['PLA', 'PETG', 'ABS']);
  assert.deepEqual(materialsIn(FEET), ['TPU']);
  assert.deepEqual(materialsIn([]), []);
  assert.deepEqual(materialsIn([{ line: 'PLA / PETG', colors: [{ name: 'PETG Black' }] }]), ['PETG'], 'a two-material line with PETG colours alone offers PETG alone');
  assert.deepEqual(materialsIn([{ line: 'PLA / PETG', colors: [{ name: 'Black' }] }]), [], 'a colour of no known material offers no chip');
});

test('a chip narrows the groups: brand groups stay with the colours of that material, empty groups go, All is the list as given', () => {
  assert.equal(filterByMaterial(CASE, 'all'), CASE, 'All returns the same array');
  assert.equal(filterByMaterial(CASE, null), CASE);
  assert.equal(filterByMaterial(CASE, undefined), CASE);
  const petg = filterByMaterial(CASE, 'PETG');
  assert.deepEqual(petg.map((g) => [g.brand, g.line]), [['Polymaker', 'PETG'], ['Elegoo', 'PLA / PETG'], ['Prusament', 'PETG']], 'PETG keeps the Polymaker PETG line, Elegoo and the Prusament PETG line (2026-11-23)');
  assert.deepEqual(petg[1].colors.map((c) => c.label), ['Elegoo PETG Black'], 'Elegoo narrowed to its PETG colour');
  assert.equal(petg[0].colors.length, FILAMENT_DB.find((b) => b.line === 'PETG').colors.length, 'a one-material line keeps every colour');
  assert.equal(petg[1].url, FILAMENT_DB.find((b) => b.brand === 'Elegoo').url, 'a group keeps its other fields');
  for (const g of petg) for (const c of g.colors) assert.equal(colorMaterial(g.line, c), 'PETG');
  const pla = filterByMaterial(CASE, 'PLA');
  assert.deepEqual(pla.map((g) => g.line), ['Panchroma™ PLA', 'Panchroma™ Silk PLA', 'Panchroma™ Translucent PLA', 'Panchroma™ Galaxy PLA', 'PLA / PETG', 'PLA', 'Burnt Titanium PLA', 'PLA', 'Galaxy PLA', 'rPLA', 'PLA', 'PLA Blend'], 'PLA drops the PETG lines and keeps the order (Panchroma Galaxy PLA after Translucent, 2026-11-04; the last PLA is Polar Filament, 2026-10-26; then Prusament Galaxy, 2026-11-01, and Prusament rPLA, PLA and PLA Blend, 2026-11-23)');
  assert.deepEqual(pla.find((g) => g.brand === 'Elegoo').colors.map((c) => c.label), ['Elegoo PLA Black', 'Elegoo PLA Grey', 'Elegoo PLA Pink', 'Elegoo PLA Sky Blue']);
  assert.deepEqual(filterByMaterial(CASE, 'ABS').map((g) => [g.brand, g.line, g.colors.length]), [['Polymaker', 'ABS Pro', 13], ['Polymaker', 'ABS Max', 6]], 'ABS keeps Polymaker\'s two ABS lines (2026-12-22)');
  assert.deepEqual(filterByMaterial(CASE, 'TPU'), [], 'no TPU outside the feet');
  assert.deepEqual(filterByMaterial(FEET, 'TPU').map((g) => g.line), ['PolyFlex™ TPU95', 'PolyFlex™ TPU90']);
  // the chip never changes the catalogue
  assert.equal(FILAMENT_DB.find((b) => b.brand === 'Elegoo').colors.length, 5);
  // a full pass through every chip accounts for every colour exactly once
  const total = CASE.reduce((n, g) => n + g.colors.length, 0);
  assert.equal(materialsIn(CASE).reduce((n, m) => n + filterByMaterial(CASE, m).reduce((k, g) => k + g.colors.length, 0), 0), total, 'PLA + PETG + ABS = every colour a case is offered');
});

test('label -> material over the catalogue: what the "In this build" row keys on', () => {
  const by = labelMaterials(FILAMENT_DB);
  assert.equal(by.size, FILAMENT_DB.reduce((n, b) => n + b.colors.length, 0), 'one entry per label (labels are unique)');
  assert.equal(by.get('Elegoo PETG Black'), 'PETG');
  assert.equal(by.get('Elegoo PLA Black'), 'PLA');
  assert.equal(by.get('Panchroma Silk Gold'), 'PLA');
  assert.equal(by.get('Polymaker PolyFlex TPU95 Black'), 'TPU');
  assert.equal(by.get('Polymaker ABS Pro Galaxy Black'), 'ABS');
  assert.equal(by.get('Printed Solid Mystery Orange'), 'PLA');
  assert.equal(by.get('not a filament'), undefined);
  assert.equal([...by.values()].filter((m) => m === 'PETG').length, FILAMENT_DB.filter((b) => b.line === 'PETG').reduce((a, b) => a + b.colors.length, 0) + 1, 'the PETG labels: the Polymaker and Prusament lines and Elegoo’s one');
});

/* ONE ROW PER BRAND (2026-12-07): the filament list's brands, the pinned one first, their lines folded into filament types */
test('a line reads as its type inside its brand: the trademark word goes, a plain line stays', () => {
  assert.equal(lineType('Panchroma™ Silk PLA'), 'Silk PLA');
  assert.equal(lineType('Panchroma™ PLA'), 'PLA');
  assert.equal(lineType('PolyFlex™ TPU95'), 'TPU95');
  assert.equal(lineType('PETG'), 'PETG');
  assert.equal(lineType('Burnt Titanium PLA'), 'Burnt Titanium PLA');
  assert.equal(lineType('rPLA'), 'rPLA');
});

test('the real catalogue as brand rows: Polymaker pinned, the rest A to Z, every colour once, types in their order', () => {
  const CASE = FILAMENT_DB.filter((b) => !/TPU/.test(b.line)), FEET = FILAMENT_DB.filter((b) => /TPU/.test(b.line));
  const rows = brandRows(CASE);
  assert.equal(PINNED_BRAND, 'Polymaker');
  assert.deepEqual(rows.map((r) => r.brand), ['Polymaker', 'Elegoo', 'ERYONE', 'Polar Filament', 'Printed Solid', 'Prusament'], 'the pinned brand, then alphabetical whatever the case of the letters');
  const labels = rows.flatMap((r) => r.types.flatMap((t) => t.colors.map((c) => c.label)));
  assert.equal(labels.length, CASE.reduce((n, b) => n + b.colors.length, 0), 'no colour lost or doubled');
  assert.equal(new Set(labels).size, labels.length);
  for (const r of rows) assert.equal(r.count, r.types.reduce((n, t) => n + t.colors.length, 0), `${r.brand}: the row's count is its colours`);
  const types = Object.fromEntries(rows.map((r) => [r.brand, r.types.map((t) => t.type)]));
  assert.deepEqual(types.Polymaker, ['PLA', 'Silk PLA', 'Translucent PLA', 'Galaxy PLA', 'PETG', 'ABS Pro', 'ABS Max'], 'plain PLA first, its finishes, then PETG (the catalogue lists PETG third), then ABS');
  assert.deepEqual(types.Prusament, ['PLA', 'Galaxy PLA', 'rPLA', 'PLA Blend', 'PETG'], 'other PLA types after the named finishes, in the catalogue\'s order');
  assert.deepEqual(types.Elegoo, ['PLA', 'PETG'], 'the line that sells two materials is split by each colour\'s own');
  const elegoo = rows.find((r) => r.brand === 'Elegoo');
  assert.deepEqual(elegoo.types.map((t) => t.colors.map((c) => c.label)), [['Elegoo PLA Black', 'Elegoo PLA Grey', 'Elegoo PLA Pink', 'Elegoo PLA Sky Blue'], ['Elegoo PETG Black']]);
  assert.deepEqual(rows.find((r) => r.brand === 'Polymaker').materials, ['PLA', 'PETG', 'ABS']);
  assert.deepEqual(rows.find((r) => r.brand === 'Polar Filament').materials, ['PLA']);
  // the feet: TPU alone, one brand, its two hardnesses
  assert.deepEqual(brandRows(FEET).map((r) => [r.brand, r.materials, r.types.map((t) => t.type)]), [['Polymaker', ['TPU'], ['TPU95', 'TPU90']]]);
  // narrowed first, as the picker's chips do: a brand with nothing left has no row
  assert.deepEqual(brandRows(filterByMaterial(CASE, 'PETG')).map((r) => [r.brand, r.types.map((t) => t.type)]), [['Polymaker', ['PETG']], ['Elegoo', ['PETG']], ['Prusament', ['PETG']]]);
  assert.deepEqual(brandRows([]), []);
  // a colour on a two-material line whose name says neither material is kept, under the line's own name
  const odd = brandRows([{ brand: 'X', line: 'PLA / PETG', url: 'u', colors: [{ name: 'PLA Red', label: 'X PLA Red', hex: '#f00' }, { name: 'Mystery', label: 'X Mystery', hex: '#000' }] }]);
  assert.deepEqual(odd[0].types.map((t) => [t.type, t.colors.map((c) => c.label)]), [['PLA', ['X PLA Red']], ['PLA / PETG', ['X Mystery']]]);
  assert.equal(odd[0].count, 2);
  assert.deepEqual(brandRows(CASE, 'Prusament').map((r) => r.brand)[0], 'Prusament', 'the pin is a parameter, not a habit of the sort');
});

test('a closed brand row shows six of its colours, spread over the whole range; a small brand shows what it has', () => {
  const rows = brandRows(FILAMENT_DB.filter((b) => !/TPU/.test(b.line)));
  const poly = rows.find((r) => r.brand === 'Polymaker'), chips = brandChips(poly);
  assert.equal(chips.length, 6);
  assert.equal(new Set(chips.map((c) => c.label)).size, 6, 'six different colours');
  const typeOf = (c) => poly.types.find((t) => t.colors.includes(c)).type;
  assert.ok(new Set(chips.map(typeOf)).size >= 3, `drawn from across its types, not its first six (${chips.map(typeOf).join(', ')})`);
  assert.equal(brandChips(rows.find((r) => r.brand === 'ERYONE')).length, 1);
  assert.equal(brandChips(rows.find((r) => r.brand === 'Elegoo')).length, 5);
  assert.equal(brandChips(poly, 3).length, 3);
});
