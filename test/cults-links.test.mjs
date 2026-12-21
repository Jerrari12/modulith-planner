/* CULTS 3D LINKS: A REAL PAGE OR NONE (2026-11-27).
 *
 * Joey hid Cults on 2026-10-18 because a part without a Cults page turned into a Cults site search ("if it doesn't exist
 * on their site it instead does a standard search"), and brought it back on 2026-11-27 once the MODULITH pages were up
 * ("we should have another session start adding the cults links to the planner and catalog"). So:
 *   - every Cults url in the catalog (js/catalog/data.js `c:`) and the viewer's tables (js/generate.js `c:`) is a Cults
 *     MODEL page, and the catalog has no Cults search builder, so partLinks never returns a Cults search;
 *   - the two tables agree, and the side cover pages agree with js/workspaces/parts.js;
 *   - a Parts row with no Cults page shows the first shown store that has the part (rowLink), never Cults;
 *   - the entries with NO Cults page are listed below: the Glass Top Coffee Station Kit, which Joey left off Cults,
 *     and five single-size drawer pages. Giving one a `c:` means taking it off that list here;
 *   - the viewer's faceplate-style swap (main.js FACEPLATE_STYLES) carries each family's Cults page too.
 * The urls are the live MODULITH Cults pages of the vault's uploads ledger (docs/marketplace/pages.csv, platform cults,
 * its `planner keys` column). Cults answers automated checks with Cloudflare's challenge, so they are not fetched here. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { rowLink } from '../js/workspaces/parts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(read(f), ctx, { filename: f });
// round-tripped through JSON: the catalog runs in its own vm realm
const cat = JSON.parse(vm.runInContext('JSON.stringify({ LINK_OVERRIDES, TRY_FREE, stores: STORES.map((s) => ({ id: s.id, key: s.key, search: !!s.search })) })', ctx));
const GEN2 = vm.runInContext('GEN2', ctx);
const partLinks = vm.runInContext('partLinks', ctx);
const links = (name) => JSON.parse(JSON.stringify(partLinks(name)));

/* the viewer's two tables, read as the object literals they are (generate.js does not export them) */
const gen = read('js/generate.js');
const literal = (start) => {
  const a = gen.indexOf(start); assert.ok(a >= 0, `${start} is in generate.js`);
  const b = gen.indexOf('\n};', a);
  return new Function(`return ${gen.slice(a + start.length - 1, b + 2)}`)();
};
const LINKS = literal('const LINKS = {');
const LINKS_BY_LEN = literal('const LINKS_BY_LEN = {');

const CULTS_PAGE = /^https:\/\/cults3d\.com\/en\/3d-model\/[a-z-]+\/[a-z0-9-]+$/;
const LENGTHS = [59, 115, 165, 185, 240, 270];

test('the catalog has no Cults search builder, and every Cults url in either table is a Cults model page', () => {
  assert.deepEqual(cat.stores.find((s) => s.id === 'cults'), { id: 'cults', key: 'c', search: false });
  const urls = [
    ...Object.values(cat.LINK_OVERRIDES).map((v) => v.c),
    ...Object.values(cat.TRY_FREE).map((v) => v.c),
    ...Object.values(LINKS).map((v) => v.c),
    ...Object.values(LINKS_BY_LEN).flatMap((fam) => Object.values(fam).map((v) => v.c)),
  ].filter(Boolean);
  assert.ok(urls.length >= 120, `the control: ${urls.length} Cults urls`);
  for (const u of urls) assert.match(u, CULTS_PAGE, `${u} is a Cults model page, not a search`);
  // nothing in the shipped code builds a Cults search any more
  for (const f of ['js/catalog/data.js', 'js/generate.js', 'js/main.js', 'js/workspaces/parts.js'])
    assert.doesNotMatch(read(f), /cults3d\.com\/en\/search/, `${f} has no Cults search url`);
});

/* every LINK_OVERRIDES entry WITHOUT a Cults page, 2026-12-02 (later the same day): the Glass Top Coffee Station Kit,
   which Joey left off Cults (Club-only on Printables), and the five single-size drawer pages (their sizes are on the
   length's Drawers - All page on Cults, which a row reaches through its collection) */
const NO_CULTS_PAGE = [
  'MODULITH Glass Top Coffee Station Kit 240',
  'GEN2 185-1W-3H Classic Drawer', 'GEN2 185-2W-1H Decor Drawer', 'GEN2 185-4W-0.5H Decor Drawer', 'GEN2 240-2W-2H Decor Drawer',
  'GEN2 240-2W-0.5H Classic Drawer',
  // 2026-12-21: two Thangs-only entries, the 115's 1W and 2W extenders (Thangs 1504075 holds only those); their Cults page is
  // the 115 Case Extenders collection's, reached through it (test/extender-thangs.test.mjs checks it resolves)
  'GEN2 115 Case Extender - 1W-1H', 'GEN2 115 Case Extender - 2W-1H',
];

test('which entries link Cults: 96 do, and the rest are exactly the known gaps', () => {
  // 89 on 2026-12-02; +6 with the Classic Open Bin Drawers pages (2026-12-04); +1 Push-Click (Cults 5491944, 2026-12-19)
  const keys = Object.keys(cat.LINK_OVERRIDES);
  const without = keys.filter((k) => !cat.LINK_OVERRIDES[k].c);
  assert.deepEqual([...without].sort(), [...NO_CULTS_PAGE].sort());
  assert.equal(keys.length - without.length, 96);
  assert.deepEqual(Object.keys(cat.TRY_FREE).filter((k) => cat.TRY_FREE[k].c), ['GEN2 EdgeLabel Decor Faceplate - 1W-1H']);
});

test('partLinks: a part with a Cults page carries it exactly; a part without one has no Cults entry at all', () => {
  const c = (name) => links(name).stores.find((s) => s.id === 'cults');
  assert.deepEqual(c('GEN2 185 Case - 2W-1H'), { id: 'cults', label: 'Cults 3D', url: 'https://cults3d.com/en/3d-model/tool/modulith-185-cases-all', exact: true });
  assert.equal(c('MODULITH Glass Top Coffee Station Kit 240'), undefined, 'no Cults page (left off Cults): no Cults entry, not a search');
  assert.equal(c('GEN2 270 Classic Drawers - All').url, 'https://cults3d.com/en/3d-model/tool/gen2-slim-drawers-large', 'the old GEN2 page, updated in place: same id, old address');
  assert.equal(c('GEN2 Hardware').url, 'https://cults3d.com/en/3d-model/tool/modulith-hardware', 'the Hardware page, which the QuickLocks, stoppers and magnet clips link');
  assert.equal(c('GEN2 Under Table Rails - 240').url, 'https://cults3d.com/en/3d-model/tool/modulith-240-under-table-rails');
  assert.equal(c('GEN2 Cabinet Hinge (1H) - Left-Hinged Door').url, 'https://cults3d.com/en/3d-model/tool/modulith-cabinet-hardware');
  assert.equal(c('GEN2 Essential Door - 2W-2H').url, 'https://cults3d.com/en/3d-model/tool/modulith-essential-cabinet-doors');
  assert.equal(c('GEN2 Chevron Door - 2W-2H').url, 'https://cults3d.com/en/3d-model/tool/modulith-chevron-cabinet-doors');
  assert.equal(c('GEN2 115-2W-1H Classic Drawer').url, 'https://cults3d.com/en/3d-model/tool/gen2-drawers-medium', 'through its collection');
  assert.equal(c('GEN2 59 Case Extenders').url, 'https://cults3d.com/en/3d-model/tool/modulith-59-case-extenders');
  assert.equal(c('GEN2 QuickLock - Left'), undefined, 'a part with no link entry at all');
  // a single-size page's size reaches its length's Drawers - All page on Cults through the collection; that page holds it
  // (the uploads ledger, files.csv: 185-1W-3H Classic Drawer.stl on Cults 2559148, 240-2W-05H Classic Drawer.stl on 5318669)
  assert.equal(c('GEN2 185-1W-3H Classic Drawer').url, 'https://cults3d.com/en/3d-model/tool/gen2-modular-drawers-standard');
  assert.equal(c('GEN2 240-2W-0.5H Classic Drawer').url, 'https://cults3d.com/en/3d-model/tool/modulith-240-classic-drawers-all');
  // Printables and Thangs keep their search fallback (decisions.md, 2026-10-18), and the old shape is unchanged
  const l = links('GEN2 QuickLock - Left');
  assert.deepEqual(l.stores.map((s) => s.id), ['printables', 'thangs', 'makerworld']);
  assert.deepEqual(Object.keys(l), ['stores', 'printables', 'thangs', 'exactP', 'exactT']);
});

test('the viewer\'s tables mirror the catalog\'s Cults pages, entry for entry', () => {
  const fam = {
    shelfInsert: 'GEN2 {L} Shelf Inserts', cases: 'GEN2 {L} Cases - All', extender: 'GEN2 {L} Case Extenders',
    decor: 'GEN2 {L} Decor Drawers - All', classic: 'GEN2 {L} Classic Drawers - All', covers: 'GEN2 {L} Covers', fr: 'GEN2 {L} Foot Rails',
    chipsClassic: 'MODULITH {L} Classic Filament Sample Chip Drawers', chipsDecor: 'MODULITH {L} Decor Filament Sample Chip Drawers',
    openBin: 'MODULITH {L} Classic Open Bin Drawers',
    kit: 'GEN2 Table Top Kit V2 - {L}', wall: 'GEN2 Wall Mount Kit - Lite - {L}', rail: 'GEN2 Under Table Rails - {L}',
  };
  let n = 0;
  for (const [f, pattern] of Object.entries(fam)) for (const L of LENGTHS) {
    const v = LINKS_BY_LEN[f][L]; if (!v) continue;
    const key = pattern.replace('{L}', L);
    assert.equal(v.c, cat.LINK_OVERRIDES[key]?.c, `${f}[${L}] and "${key}"`); n++;
  }
  const shared = { fp: 'GEN2 Decor - Faceplates - Essential Series', fpe: 'GEN2 Decor - Faceplates - EdgeLabel Series',
    fpc: 'GEN2 Decor - Faceplates - Classic Pro Series', fpcl: 'GEN2 Decor - Faceplates - Classic Series',
    fpch: 'GEN2 Decor - Faceplates - Chevron Series', h: 'GEN2 Decor Handles - Deco Series', hb: 'GEN2 Decor Handles - BlockBar Series',
    hc: 'GEN2 Decor Handles - Crystal Series', hw: 'GEN2 Hardware', kit: 'GEN2 Table Top Kit V2 - 185', wall: 'GEN2 Wall Mount Kit - Lite - 185',
    rail: 'GEN2 Under Table Rails - 185' };
  for (const [k, key] of Object.entries(shared)) { assert.equal(LINKS[k].c, cat.LINK_OVERRIDES[key]?.c, `LINKS.${k} and "${key}"`); n++; }
  assert.ok(n >= 70, `the control: ${n} entries compared`);
  // the Gridfinity table is still empty in the viewer (its rows read "coming soon" there), so it has no Cults page either
  assert.deepEqual(LINKS_BY_LEN.gridfinity, {});
});

test('the viewer\'s faceplate-style swap carries each family\'s Cults page, as generate.js LINKS does', () => {
  const src = read('js/main.js');
  const a = src.indexOf('const FACEPLATE_STYLES = ['), b = src.indexOf('\n];', a);
  assert.ok(a >= 0 && b > a, 'FACEPLATE_STYLES is in main.js');
  const styles = [...src.slice(a, b).matchAll(/\{ key: '(\w+)'[\s\S]*?links: (\{[^}]*\}) \}/g)].map((m) => [m[1], new Function(`return ${m[2]}`)()]);
  const fam = { essential: 'fp', classic: 'fpcl', edgelabel: 'fpe', classicpro: 'fpc', chevron: 'fpch' };
  assert.deepEqual(styles.map(([k]) => k).sort(), Object.keys(fam).sort(), 'the five faceplate families');
  for (const [k, l] of styles) {
    assert.deepEqual(l, { p: LINKS[fam[k]].p, t: LINKS[fam[k]].t, c: LINKS[fam[k]].c }, `${k} and LINKS.${fam[k]}`);
    assert.match(l.c, CULTS_PAGE, `${k}: a Cults model page`);
  }
});

test('the side cover pages: generate.js and the parts list carry the same six Cults pages', () => {
  const src = read('js/workspaces/parts.js');
  for (const L of LENGTHS) {
    const m = new RegExp(`^  ${L}: \\{ printables: '[^']+', thangs: '[^']+', cults: '([^']+)' \\},$`, 'm').exec(src);
    assert.ok(m, `parts.js SIDE_COVER_PAGES[${L}] has a Cults page`);
    assert.equal(LINKS_BY_LEN.sideCover[L].c, m[1], `the ${L} side covers`);
    assert.equal(m[1], `https://cults3d.com/en/3d-model/tool/modulith-${L}-side-covers`);
  }
});

test('rowLink: the chosen store when the part has it, else the first shown store that does, named for that store', () => {
  const cases = links('GEN2 185 Case - 2W-1H'), noPage = links('MODULITH Glass Top Coffee Station Kit 240'), quick = links('GEN2 QuickLock - Left');
  assert.equal(rowLink(cases, 'cults').id, 'cults');
  assert.equal(rowLink(cases, 'thangs').id, 'thangs');
  assert.deepEqual([rowLink(noPage, 'cults').id, rowLink(noPage, 'cults').exact], ['printables', true], 'no Cults page: its Printables page');
  assert.deepEqual([rowLink(quick, 'cults').id, rowLink(quick, 'cults').exact], ['printables', false], 'no page anywhere: the Printables search it had');
  assert.equal(rowLink(null, 'cults'), null, 'an unreleased row has no links');
  assert.equal(rowLink(cases, 'makerworld').id, 'makerworld', 'a hidden store is never chosen (readStore), so it is not filtered here');
});

test('a whole build with Cults chosen: every row links a Cults page or falls back to Printables, never a Cults search', () => {
  const b = { mount: 'tabletop', length: 185, gridW: 3, gridH: 2, nextId: 9, feet: 'tpu', faceStyle: 'classic', handleStyle: 'deco',
    placed: [
      { id: 1, x: 0, y: 0, w: 2, hh: 2, fill: 'decor', closure: 'magnet' },
      { id: 2, x: 2, y: 0, w: 1, hh: 2, fill: 'classic' },
      { id: 3, x: 0, y: 2, w: 3, hh: 2, fill: 'decor' },
    ] };
  sanitizeBuild(b, GEN2);
  const rows = bomRows(computeBom(b, GEN2) || [], partLinks).filter((r) => r.links);
  assert.ok(rows.length >= 8, `the control: ${rows.length} linked rows`);
  const shown = rows.map((r) => ({ name: r.name, link: JSON.parse(JSON.stringify(rowLink(r.links, 'cults'))) }));
  for (const { name, link } of shown) {
    assert.ok(link, `${name} has a link`);
    if (link.id === 'cults') assert.ok(link.exact && CULTS_PAGE.test(link.url), `${name}: a real Cults page`);
    else assert.equal(link.id, 'printables', `${name}: falls back to Printables`);
  }
  const onCults = shown.filter((s) => s.link.id === 'cults').map((s) => s.name);
  for (const want of [/Case - /, /Decor Drawer$/, /Classic Drawer$/, /Cover (Lower|Upper)/, /Faceplate/, /Foot \(TPU\)/])
    assert.ok(onCults.some((n) => want.test(n)), `a ${want} row links Cults: ${onCults.join(' · ')}`);
});

test('every official kit: each part\'s Cults link in the generated manifest is a Cults model page', async () => {
  const { generateManifest, migrateOfficialBuild } = await import(new URL('file://' + join(root, 'js', 'generate.js').replace(/\\/g, '/')).href);
  const files = readdirSync(join(root, 'builds')).filter((f) => f.endsWith('.json') && f !== 'index.json');
  let withCults = 0;
  for (const f of files) {
    const file = JSON.parse(read(join('builds', f)));
    const m = generateManifest(migrateOfficialBuild(file.build, file.buildVersion)).manifest;
    assert.ok(m, `${f} generates`);
    for (const p of m.parts) {
      if (!p.links?.c) continue;
      assert.match(p.links.c, CULTS_PAGE, `${f}: ${p.label}`);
      withCults++;
    }
  }
  assert.ok(withCults > files.length * 3, `the control: ${withCults} parts with a Cults page across ${files.length} kits`);
});
