/* THE ESSENTIAL FACEPLATES, HELD ONCE (Joey, 2026-12-14). A faceplate depends only on its width and height, so the
   parts library keeps each of the 18 Essential faceplates once, in parts/faceplates/, where it used to keep a
   byte-identical copy in every length folder (94 files for 18 models). js/config.js partPath says which file a part
   is; main.js partUrl loads by it. This checks the rule, the library it describes (parts/ is the gen2-parts checkout,
   a junction locally and CI's second checkout) and that the page loads every part by node through it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { partPath, SHARED_DIR, SHARED_PART, ASSET_BASE } from '../js/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const parts = join(root, 'parts');
const LENGTHS = readdirSync(parts, { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d+$/.test(d.name)).map((d) => d.name);
const sizesIn = (dir, family) => readdirSync(dir).map((f) => f.match(new RegExp(`^Faceplate_${family}_(\\dW-\\d+H)\\.lib\\.glb$`))).filter(Boolean).map((m) => m[1]).sort();

test('partPath: an Essential faceplate is one file for every length, every other part its length\'s own', () => {
  for (const L of ['59', '115', '165', '185', '240', '270']) {
    assert.equal(partPath(L, 'Faceplate_Essential_2W-1H'), 'parts/faceplates/Faceplate_Essential_2W-1H.lib.glb', L);
    assert.equal(partPath(L, 'Faceplate_Essential_1W-05H'), 'parts/faceplates/Faceplate_Essential_1W-05H.lib.glb', L);
    // the other families, the doors and the cases stay in their length's pool
    assert.equal(partPath(L, 'Faceplate_Chevron_2W-1H'), `parts/${L}/Faceplate_Chevron_2W-1H.lib.glb`, L);
    assert.equal(partPath(L, 'Door_Essential_1W-1H'), `parts/${L}/Door_Essential_1W-1H.lib.glb`, L);
    assert.equal(partPath(L, `${L}-2W-1H_Case`), `parts/${L}/${L}-2W-1H_Case.lib.glb`, L);
  }
  assert.equal(SHARED_DIR, 'parts/faceplates/');
  assert.ok(!SHARED_PART.test('Faceplate_Essential_2W-1H_BODY') && !SHARED_PART.test('xFaceplate_Essential_2W-1H'), 'the whole node name, nothing near it');
});

/* The planner reads parts/faceplates/ only, so a copy left in a length folder is harmless as long as it is the same bytes.
   The move is published in steps (Sol 01a27667): the shared folder first, the planner next, the length-folder copies
   deleted last, once tabs opened before the planner deploy are gone, so this checks the shared folder and lets a
   leftover copy pass only when it equals it. The library branch itself holds each faceplate once. */
test('the library holds the 18 Essential faceplates in parts/faceplates/, and a copy left in a length folder is the same file', () => {
  const shared = join(root, SHARED_DIR);
  assert.ok(existsSync(shared), `${SHARED_DIR} is missing from the parts checkout`);
  const once = sizesIn(shared, 'Essential');
  assert.equal(once.length, 18, `18 Essential sizes in ${SHARED_DIR} (${once.join(', ')})`);
  // the same 18 sizes every other family has at a full length: nothing lost in the move
  assert.deepEqual(once, sizesIn(join(parts, '240'), 'Chevron'), 'the same sizes as the Chevron family in parts/240');
  assert.deepEqual(readdirSync(shared).filter((f) => !SHARED_PART.test(f.replace(/\.lib\.glb$/, ''))), [], `only Essential faceplates in ${SHARED_DIR}`);
  const differ = [];
  for (const L of LENGTHS) for (const size of sizesIn(join(parts, L), 'Essential')) {
    const f = `Faceplate_Essential_${size}.lib.glb`;
    if (!readFileSync(join(parts, L, f)).equals(readFileSync(join(shared, f)))) differ.push(`parts/${L}/${f}`);
  }
  assert.deepEqual(differ, [], 'a length-folder copy that is not the shared file would show a different faceplate on a tab opened before the move');
});

test('the page loads every part by node through partUrl, and only the parts host\'s pools read the shared folder', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  assert.equal((main.match(/loadAsync\(partUrl\(node\)\)/g) || []).length, 3, 'the build\'s instances, the faceplate families and the templates by node');
  assert.doesNotMatch(main, /\$\{PARTS_BASE\}\$\{node\}\.lib\.glb/, 'no load by node around partUrl');
  const def = main.match(/const partUrl = \(node\) => ([^\n]+)/);
  assert.ok(def, 'partUrl is defined');
  // run it as written, for a kit's own folder and for the parts host's pool
  const partUrl = (PARTS_BASE) => new Function('ASSET_BASE', 'SHARED_DIR', 'SHARED_PART', 'PARTS_BASE', `return (node) => ${def[1].replace(/;\s*$/, '')}`)(ASSET_BASE, SHARED_DIR, SHARED_PART, PARTS_BASE);
  const host = partUrl(ASSET_BASE + 'parts/115/'), kit = partUrl('kits/tabletop-185/parts/');
  assert.equal(host('Faceplate_Essential_2W-1H'), ASSET_BASE + 'parts/faceplates/Faceplate_Essential_2W-1H.lib.glb');
  assert.equal(host('Faceplate_Chevron_2W-1H'), ASSET_BASE + 'parts/115/Faceplate_Chevron_2W-1H.lib.glb');
  assert.equal(kit('Faceplate_Essential_2W-1H'), 'kits/tabletop-185/parts/Faceplate_Essential_2W-1H.lib.glb', 'a static kit keeps its own copy');
});
