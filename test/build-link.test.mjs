/* Packed build links (js/build-link.js): every link the planner has ever written still opens exactly as before, a packed
   link opens to the same record, the address is packed without a slower pack overwriting a newer save, and a link that is
   cut short, damaged or crafted to inflate fails as a damaged link and never as a hang or an allocation.
   The 2026-11-30 report: a 50-unit build's link was about 6,000 characters and arrived cut at Discord's 2,000. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, constants as zlibConstants } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
/* a fresh copy of the module each time: no cache of values it packed, so an unpack really inflates */
const fresh = () => import(`../js/build-link.js?instance=${++n}`);
const oldEncode = (json) => btoa(unescape(encodeURIComponent(json)));                       // what the planner has always written
const oldDecode = (v) => JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(v)))));   // what every reader has always done
const kits = readdirSync(join(root, 'builds')).filter((f) => f.endsWith('.json')).map((f) => {
  const d = JSON.parse(readFileSync(join(root, 'builds', f), 'utf8')); return { f, rec: d.build || d };
}).filter((k) => k.rec && Array.isArray(k.rec.placed));

function page(hash, search = '?ws=build') {
  const loc = { pathname: '/', search, hash }, writes = [];
  const hist = { state: null, replaceState(_s, _t, url) { writes.push(url); const i = url.indexOf('#'); loc.hash = i < 0 ? '' : url.slice(i); } };
  return { loc, hist, writes };
}
/* a big build like the reported one: 52 units, a stopper list naming each, some labels */
function bigBuild() {
  const ids = [...Array(28).keys()].map((i) => 32 + i).concat([...Array(24).keys()].map((i) => 61 + i));
  return { mount: 'tabletop', length: 240, printer: 'h2d', faceStyle: 'edgelabel', doorStyle: 'essential', handleStyle: 'crystal', feet: 'tpu',
    buildPlate: 'powder', removedStoppers: ids.flatMap((i) => (i < 60 ? [`${i}:0`, `${i}:1`] : [`${i}:0`])), gridW: 8, gridH: 12,
    placed: ids.map((id, k) => ({ id, x: (k % 4) * 2, y: Math.floor(k / 4) * 2, w: id < 60 ? 2 : 1, hh: id < 60 ? (k % 3 ? 2 : 4) : 1, fill: 'decor', shelves: 0, ...(k % 5 ? {} : { label: `Tristan’s Box Stock ${k} é ✓` }) })),
    nextId: 85, buildId: 'k3j9x0a1b2c3' };
}

test('every official kit packs shorter and unpacks, in another copy of the module, to the identical record', async () => {
  assert.ok(kits.length >= 30, `the kits were read (${kits.length})`);
  const A = await fresh(), B = await fresh();
  for (const { f, rec } of kits) {
    const json = JSON.stringify(rec);
    const v = await A.packJson(json);
    assert.ok(A.isPacked(v), `${f} packs`);
    assert.ok(v.length < oldEncode(json).length, `${f} is shorter packed (${v.length} vs ${oldEncode(json).length})`);
    assert.match(v, /^z[12]\.[A-Za-z0-9_-]+$/, `${f}: URL-safe`);
    assert.equal(B.unpackValue(v), json, `${f} unpacks byte for byte`);
  }
});

test('a build like the reported one fits a chat message packed, and did not plain', async () => {
  const L = await fresh(), json = JSON.stringify(bigBuild());
  const base = 'https://planner.modulith.systems/?ws=build#build=';
  const plain = base + oldEncode(json), packed = base + await L.packJson(json);
  assert.ok(plain.length > 2000, `plain ${plain.length}`);
  assert.ok(packed.length < 2000, `packed ${packed.length}`);
  assert.equal((await fresh()).unpackValue(packed.slice(base.length)), json, 'labels with ’, é and ✓ come back as written');
});

test('old links: every plain value reads exactly as the old decoder read it, and the boot leaves it alone', async () => {
  const L = await fresh();
  for (const { f, rec } of kits.slice(0, 12)) {
    const v = oldEncode(JSON.stringify(rec));
    assert.deepEqual(JSON.parse(L.unpackValue(v)), oldDecode(v), f);
    assert.deepEqual(L.recordOf('#build=' + v), oldDecode(v), `${f}: the synchronous reader`);
    const p = page('#build=' + v);
    assert.equal(L.unpackAddress(p.loc, p.hist), false);
    assert.deepEqual(p.writes, [], `${f}: a plain address is not touched at the boot`);
  }
  // a percent-encoded plain value (a chat app that escaped + / =) still reads
  let v = '', esc = '';
  for (let i = 0; i < 64 && esc === v; i++) { v = oldEncode(JSON.stringify({ ...bigBuild(), pad: '?'.repeat(i) + '>' })); esc = encodeURIComponent(v); }
  assert.notEqual(esc, v, 'a value with + / or = in it was found');
  assert.deepEqual(L.recordOf('#build=' + esc), oldDecode(esc));
  // the file-export wrapper { data } reads as its record, as the stage's decodeBuild does
  assert.equal(L.recordOf('#build=' + oldEncode(JSON.stringify({ data: { placed: [1] } }))).placed.length, 1);
});

test('the boot unpacks a packed address to the plain form the readers know, keeping the other parameters', async () => {
  const json = JSON.stringify(kits[0].rec), v = await (await fresh()).packJson(json);
  const L = await fresh();
  const p = page(`#build=${v}&labels-open`);
  assert.equal(L.unpackAddress(p.loc, p.hist), true);
  assert.equal(p.loc.hash, `#build=${oldEncode(json)}&labels-open`);
  assert.equal(p.writes[0], `/?ws=build#build=${oldEncode(json)}&labels-open`, 'path and query kept');
  const q = page(`#scheme=abc&build=${v}`);
  assert.equal(L.unpackAddress(q.loc, q.hist), true);
  assert.equal(q.loc.hash, `#scheme=abc&build=${oldEncode(json)}`, 'a build after another parameter');
});

test('a packed link cut short or damaged fails as a damaged link: nothing thrown at the boot, the address left as it came', async () => {
  const json = JSON.stringify(bigBuild()), v = await (await fresh()).packJson(json);
  for (const cut of [4, 10, 50, Math.floor(v.length / 2), v.length - 3, v.length - 1]) {
    const L = await fresh(), bad = v.slice(0, cut);
    assert.throws(() => L.unpackValue(bad), `cut at ${cut} of ${v.length}`);
    const p = page('#build=' + bad);
    assert.equal(L.unpackAddress(p.loc, p.hist), false);
    assert.deepEqual(p.writes, [], `cut at ${cut}: address untouched`);
    assert.equal(L.recordOf('#build=' + bad), null);
    assert.throws(() => oldDecode(bad), 'and the stage\'s own decoder refuses it, so the page says the link is damaged');
  }
  const L = await fresh();
  for (const bad of ['z1.', 'z1.!!!!', 'z1.' + 'A'.repeat(40), v.slice(0, 20) + 'Q' + v.slice(21)]) assert.throws(() => L.unpackValue(bad), bad.slice(0, 24));
  // the reported link: plain, cut at 2,000 characters. Unchanged by any of this, and still refused
  const cutPlain = oldEncode(json).slice(0, 2000 - 49);
  const p = page('#build=' + cutPlain);
  assert.equal(L.unpackAddress(p.loc, p.hist), false);
  assert.equal(await L.packAddress(p.loc, p.hist), false, 'an unreadable plain link is not packed either');
  assert.deepEqual(p.writes, []);
});

test('a record over the cap is never packed, a crafted link that inflates past it is refused, and so is a non-record', async () => {
  const A = await fresh();
  const huge = '{"pad":"' + ' '.repeat(A.MAX_JSON + 10) + '"}';
  assert.equal(await A.packJson(huge), oldEncode(huge), 'over the cap: written plain, as before, so it reopens anywhere');
  const bomb = 'z1.' + deflateRawSync(Buffer.from(huge)).toString('base64url');
  assert.ok(bomb.length < 20000, `a ${huge.length}-character record crafted into ${bomb.length} characters`);
  assert.throws(() => A.unpackValue(bomb), /too large/);
  const notJson = 'z1.' + deflateRawSync(Buffer.from('not a record at all '.repeat(8))).toString('base64url');
  assert.throws(() => A.unpackValue(notJson));
  assert.equal(A.recordOf('#build=' + bomb), null);
  assert.equal(A.plainHash('#build=' + bomb), '#build=' + bomb, 'an unreadable packed value is left as it is');
});

test('packAddress packs a plain address, keeps the other parameters, and never overwrites a newer save', async () => {
  const L = await fresh(), json = JSON.stringify(bigBuild());
  const p = page(`#build=${oldEncode(json)}&labels-open`);
  assert.equal(await L.packAddress(p.loc, p.hist), true);
  const m = /^#build=(z[12]\.[A-Za-z0-9_-]+)&labels-open$/.exec(p.loc.hash);
  assert.ok(m, p.loc.hash.slice(0, 40));
  assert.equal((await fresh()).unpackValue(m[1]), json, 'what it wrote opens to the same record');
  assert.deepEqual(L.recordOf(p.loc.hash), JSON.parse(json), 'and the synchronous reader reads it at once');
  assert.equal(L.plainHash(p.loc.hash), `#build=${oldEncode(json)}&labels-open`, 'the plain form back for the mugs\' seed');
  assert.equal(await L.packAddress(p.loc, p.hist), false, 'packed already: nothing to do');
  // a save lands while the pack of the older one is in flight: the older pack must not write
  const q = page(`#build=${oldEncode(json)}`);
  const newer = '#build=' + oldEncode(JSON.stringify({ ...bigBuild(), gridW: 9 }));
  const racing = L.packAddress(q.loc, q.hist);
  q.loc.hash = newer;
  assert.equal(await racing, false);
  assert.equal(q.loc.hash, newer, 'the newer save stands');
  // nothing in the address, or a kit page with no hash
  for (const h of ['', '#', '#labels-open', '#build=']) { const r = page(h); assert.equal(await L.packAddress(r.loc, r.hist), false, JSON.stringify(h)); assert.deepEqual(r.writes, []); }
});

test('the unpack is synchronous: done before the next statement, so before app.js runs', async () => {
  const v = await (await fresh()).packJson(JSON.stringify(kits[0].rec));
  const L = await fresh(), p = page('#build=' + v);
  assert.equal(L.unpackAddress(p.loc, p.hist), true, 'a boolean, not a promise');
  assert.match(p.loc.hash, /^#build=eyJ/);
});

test('a browser without CompressionStream keeps writing plain links, and still opens packed ones', async () => {
  const C = globalThis.CompressionStream, D = globalThis.DecompressionStream;
  const json = JSON.stringify(kits[0].rec), v = await (await fresh()).packJson(json);
  try {
    delete globalThis.CompressionStream; delete globalThis.DecompressionStream;
    const L = await fresh();
    assert.equal(await L.packJson(json), oldEncode(json));
    const p = page('#build=' + oldEncode(json));
    assert.equal(await L.packAddress(p.loc, p.hist), false);
    assert.deepEqual(p.writes, []);
    assert.equal(L.unpackValue(v), json, 'the decoder is the page\'s own');
  } finally { globalThis.CompressionStream = C; globalThis.DecompressionStream = D; }
});

/* the decoder (js/inflate-raw.js) against node's zlib: every level and strategy, stored blocks past 64 KiB, the browser's
   own CompressionStream output, and empty input; then damaged input throws (never loops, never passes the cap) */
test('inflateRaw decodes what zlib and CompressionStream write, byte for byte', async () => {
  const { inflateRaw } = await import('../js/inflate-raw.js');
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const samples = [Buffer.alloc(0), Buffer.from('a'), Buffer.from(JSON.stringify(bigBuild())), Buffer.alloc(200000, 0x61),
    Buffer.from(Array.from({ length: 150000 }, () => Math.floor(rnd() * 256))),   // incompressible: stored blocks past 64 KiB
    Buffer.from(Array.from({ length: 60000 }, () => 'ab{}":,0123'.charCodeAt(Math.floor(rnd() * 11)))),
    ...kits.slice(0, 8).map((k) => Buffer.from(JSON.stringify(k.rec)))];
  const Z = zlibConstants;
  for (const buf of samples) {
    for (let level = 0; level <= 9; level++) for (const strategy of [Z.Z_DEFAULT_STRATEGY, Z.Z_FILTERED, Z.Z_HUFFMAN_ONLY, Z.Z_RLE, Z.Z_FIXED]) {
      const z = deflateRawSync(buf, { level, strategy });
      assert.ok(Buffer.from(inflateRaw(new Uint8Array(z))).equals(buf), `${buf.length} bytes, level ${level}, strategy ${strategy}`);
    }
    const cs = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    assert.ok(Buffer.from(inflateRaw(cs)).equals(buf), `${buf.length} bytes from CompressionStream`);
  }
  assert.throws(() => inflateRaw(new Uint8Array(deflateRawSync(Buffer.alloc(5000, 1))), 4999), /too large/, 'the cap is exact');
  assert.equal(inflateRaw(new Uint8Array(deflateRawSync(Buffer.alloc(5000, 1))), 5000).length, 5000);
});

test('inflateRaw on damaged input: throws or returns, never hangs, never passes the cap', async () => {
  const { inflateRaw } = await import('../js/inflate-raw.js');
  let seed = 99; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const good = new Uint8Array(deflateRawSync(Buffer.from(JSON.stringify(bigBuild()))));
  const t0 = Date.now(); let threw = 0;
  for (let i = 0; i < 3000; i++) {
    const b = good.slice(0, 1 + Math.floor(rnd() * good.length));
    for (let k = 0; k < 1 + Math.floor(rnd() * 4); k++) b[Math.floor(rnd() * b.length)] ^= 1 << Math.floor(rnd() * 8);
    try { const out = inflateRaw(b, 64 * 1024); assert.ok(out.length <= 64 * 1024); } catch (e) { assert.match(String(e.message), /^inflate: /); threw++; }
  }
  for (let i = 0; i < 2000; i++) {
    const b = new Uint8Array(1 + Math.floor(rnd() * 300)); for (let k = 0; k < b.length; k++) b[k] = Math.floor(rnd() * 256);
    try { assert.ok(inflateRaw(b, 64 * 1024).length <= 64 * 1024); } catch (e) { assert.match(String(e.message), /^inflate: /); threw++; }
  }
  assert.ok(threw > 4000, `most damaged inputs are refused (${threw} of 5000)`);
  assert.ok(Date.now() - t0 < 20000, 'and quickly');
});

/* z2, the compact layout (2026-11-30): what the planner itself saves packs as z2 and comes back character for character;
   a z1 link made before it still opens; a record z2 cannot lay out exactly falls back to z1; crafted z2 is refused */
const z1Of = (json) => 'z1.' + deflateRawSync(Buffer.from(json)).toString('base64url');   // a link as the first release wrote it
async function storeRecords() {
  const vm = await import('node:vm');
  const ctx = vm.createContext({ console });
  const read = (q) => readFileSync(join(root, q), 'utf8');
  vm.runInContext(read('js/vendor/requirement-scope.js'), ctx);
  vm.runInContext(read('js/vendor/tabletop-completion.js'), ctx);
  const { GEN2, GEN2_TABLETOP } = vm.runInContext(read('js/catalog/data.js') + '\n;({ GEN2, GEN2_TABLETOP })', ctx);
  const { createStore } = await import('../js/state/store.js');
  return kits.map(({ f, rec }) => { const st = createStore(GEN2, { tabletop: GEN2_TABLETOP }); const r = st.load(JSON.parse(JSON.stringify(rec))); return r.ok ? { f, json: JSON.stringify(st.serialize()) } : null; }).filter(Boolean);
}

test('z2: every kit as the planner saves it packs as z2, shorter than z1, and comes back character for character', async () => {
  const recs = await storeRecords();
  assert.ok(recs.length >= 30, `the store saved the kits (${recs.length})`);
  const A = await fresh(), B = await fresh();
  for (const { f, json } of recs) {
    const v = await A.packJson(json);
    assert.ok(v.startsWith('z2.'), `${f}: z2 (${v.slice(0, 4)})`);
    assert.ok(v.length < z1Of(json).length, `${f}: shorter than z1 (${v.length} vs ${z1Of(json).length})`);
    assert.equal(B.unpackValue(v), json, `${f}: byte for byte`);
    assert.equal(B.plainHash('#build=' + v), '#build=' + oldEncode(json), `${f}: the plain form is the one the planner wrote`);
  }
  // the big build: about half of z1
  const big = JSON.stringify(bigBuild()), v = await A.packJson(big);
  assert.ok(v.startsWith('z2.') && v.length < z1Of(big).length * 0.7, `56 units: z2 ${v.length}, z1 ${z1Of(big).length}`);
  assert.equal(B.unpackValue(v), big);
});

test('z2: links from before it keep opening, plain and z1 alike', async () => {
  const L = await fresh();
  for (const { f, rec } of kits.slice(0, 15)) {
    const json = JSON.stringify(rec);
    assert.equal(L.unpackValue(z1Of(json)), json, `${f}: z1`);
    assert.equal(L.unpackValue(oldEncode(json)), json, `${f}: plain`);
    const p = page('#build=' + z1Of(json));
    assert.equal(L.unpackAddress(p.loc, p.hist), true);
    assert.equal(p.loc.hash, '#build=' + oldEncode(json), `${f}: a z1 address unpacks to the plain form`);
  }
});

test('z2: a record it cannot lay out exactly falls back to z1, and a new field rides along in z2', async () => {
  const L = await fresh(), base = bigBuild();
  const variants = {
    'a unit without shelves': { ...base, placed: base.placed.map((u, i) => { if (i !== 3) return u; const { shelves, ...rest } = u; return rest; }) },
    'unit keys in another order': { ...base, placed: base.placed.map((u, i) => (i === 2 ? { x: u.x, id: u.id, y: u.y, w: u.w, hh: u.hh, fill: u.fill, shelves: u.shelves } : u)) },
    'record keys in another order': Object.fromEntries(Object.entries(base).reverse()),
    'an unknown key between known ones': Object.fromEntries(Object.entries(base).flatMap(([k, v]) => (k === 'gridW' ? [['zzNew', 1], [k, v]] : [[k, v]]))),
  };
  for (const [name, rec] of Object.entries(variants)) {
    const json = JSON.stringify(rec), v = await L.packJson(json);
    assert.ok(v.startsWith('z1.'), `${name}: z1 (${v.slice(0, 3)})`);
    assert.equal((await fresh()).unpackValue(v), json, `${name}: and opens exactly`);
  }
  // stopper keys it cannot number-encode are carried as they are, still in z2 and still exact
  for (const keys of [['32:0', '33:9'], ['032:0'], ['32:0', 'junk']]) {
    const json = JSON.stringify({ ...base, removedStoppers: keys }), v = await L.packJson(json);
    assert.ok(v.startsWith('z2.'), JSON.stringify(keys));
    assert.equal((await fresh()).unpackValue(v), json, JSON.stringify(keys));
  }
  // a field the planner adds later, appended after the known ones as BUILD_FIELDS always has been: still z2, kept exactly
  const later = JSON.stringify({ ...base, someFutureField: { a: [1, 2], b: 'x' }, __proto__x: 1 });
  const v = await L.packJson(later);
  assert.ok(v.startsWith('z2.'), 'a new trailing field stays z2');
  assert.equal((await fresh()).unpackValue(v), later);
  // a record over the cap whose layout fits under it (Sol 01a22fce): never a z2 the reader would refuse
  const over = JSON.stringify({ placed: Array.from({ length: 20000 }, (_, i) => ({ id: i + 1, x: 0, y: 0, w: 1, hh: 1, fill: 'decor', shelves: [], label: 'a'.repeat(40) })) });
  assert.ok(over.length > L.MAX_JSON, `the record is over the cap (${over.length})`);
  const ov = await L.packJson(over);
  assert.ok(!ov.startsWith('z2.') && !ov.startsWith('z1.'), `written plain (${ov.slice(0, 3)})`);
  assert.equal(L.unpackValue(ov), over, 'and it opens');
  // unit fields beyond the seven (label, name, closure, variant, a parts layout) and unknown fills ride exactly
  const rich = JSON.stringify({ ...base, placed: [
    { id: 5, x: 0, y: 0, w: 2, hh: 2, fill: 'decor', shelves: 0, label: 'M3 ’screws’ ✓', labelBadge: { icon: 'screw' }, closure: 'magnet', variant: 'parts', partsLayout: { v: 2, comps: [{ x0: 0, x1: 10 }] } },
    { id: 9, x: 2, y: 0, w: 1, hh: 3, fill: 'shelf', shelves: 2, lip: 'both' },
    { id: 7, x: 3, y: 0, w: 1, hh: 2, fill: 'something-new', shelves: 0, name: 'Bin' }] });
  const r = await L.packJson(rich);
  assert.ok(r.startsWith('z2.'));
  assert.equal((await fresh()).unpackValue(r), rich);
});

test('z2: crafted or damaged layouts are refused as damaged links, and build nothing on the prototype', async () => {
  const L = await fresh();
  const z2 = (payload) => 'z2.' + deflateRawSync(Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload))).toString('base64url');
  for (const [name, bad] of Object.entries({
    'not JSON': 'not json', 'not an array': { a: 1 }, 'another version': [3, 1, 'wall'], 'a negative mask': [2, -1],
    'values missing': [2, 7, 'wall'], 'units not in sevens': [2, 2 ** 16, [[1, 0, 0, 1, 2, 0], {}]],
    'a unit field named like a core one': [2, 2 ** 16, [[1, 0, 0, 1, 2, 0, 0], { 0: [['id', 99]] }]],
    'too many units': [2, 2 ** 16, [new Array(7 * 20001).fill(0), {}]],
    'a bad stopper': [2, 2 ** 13, [-5]], 'extras not last': [2, 1, 'wall', [['a', 1]], 'more'],
    'an extra that repeats a key': [2, 1, 'wall', [['mount', 'rail']]],
  })) {
    assert.throws(() => L.unpackValue(z2(bad)), name);
    const p = page('#build=' + z2(bad));
    assert.equal(L.unpackAddress(p.loc, p.hist), false, `${name}: the address left as it came`);
    assert.equal(L.recordOf('#build=' + z2(bad)), null);
  }
  const v = await L.packJson(JSON.stringify(bigBuild()));
  for (const cut of [5, 30, Math.floor(v.length / 2), v.length - 2]) assert.throws(() => L.unpackValue(v.slice(0, cut)), `z2 cut at ${cut}`);
  // a key named __proto__ arrives as an own field, never as the record's prototype
  const rec = JSON.parse((await fresh()).unpackValue(z2([2, 1, 'wall', [['__proto__', { polluted: true }]]])));
  assert.equal(Object.getPrototypeOf(rec), Object.prototype);
  assert.equal(({}).polluted, undefined);
});

test('the page unpacks before app.js loads, packs after each address write, and the mugs seed on the plain form', () => {
  const boot = readFileSync(join(root, 'js/boot.js'), 'utf8');
  // the unpack is a static import BEFORE app.js (a sibling evaluates fully before the next begins), and app.js stays a static
  // import: a dynamic one would run main.js after the load event, missing its load listener (Sol 01a22f90, measured in Chrome)
  assert.match(boot, /^import '\.\/link-boot\.js';\s*\nimport '\.\/app\.js';/m);
  assert.doesNotMatch(boot, /import\(\s*'\.\/app\.js'/, 'no dynamic import of app.js');
  assert.match(boot, /\npackAddress\(\);\s*$/);
  assert.match(readFileSync(join(root, 'js/link-boot.js'), 'utf8'), /^unpackAddress\(\);$/m);
  const app = readFileSync(join(root, 'js/app.js'), 'utf8');
  const writes = app.match(/history\.replaceState\(history\.state, '', `\$\{location\.pathname\}\$\{location\.search\}#build=\$\{btoa\(unescape\(encodeURIComponent\(snap\)\)\)\}`\);/g) || [];
  const packed = app.match(/#build=\$\{btoa\(unescape\(encodeURIComponent\(snap\)\)\)\}`\); packAddress\(\);/g) || [];
  assert.ok(writes.length >= 2, `the store's save and the stood-layout write (${writes.length})`);
  assert.equal(packed.length, writes.length, 'every write of the build into the address is followed by a pack');
  const done = readFileSync(join(root, 'js/scenes/done.js'), 'utf8');
  // the mugs' plan takes the link's PLAIN form (mugPlanFor, 2026-12-08: it hashes it for the plan and again, salted, for the rare mug)
  assert.match(done, /mugPlanFor\(plainHash\(location\.hash\)/);
  assert.match(readFileSync(join(root, 'js/scenes/done-fit.js'), 'utf8'), /return mugPlan\(rngFrom\(hashSeed\(key\)\), \{ \.\.\.opts, rare: rngFrom\(hashSeed\('hotmakes\|' \+ key\)\) \}\);/);
  const wf = readFileSync(join(root, '.github/workflows/pages.yml'), 'utf8');
  assert.match(wf, /'\.\/link-boot\.js\?v=\$V'\|" js\/boot\.js/);
  assert.match(wf, /'\.\/build-link\.js\?v=\$V'\|" js\/app\.js js\/link-boot\.js/);
  assert.match(wf, /'\.\/inflate-raw\.js\?v=\$V'\|" js\/build-link\.js/);
  assert.match(wf, /'\.\.\/build-link\.js\?v=\$V'\|" js\/scenes\/done\.js/);
});

/* THE CODE'S FORM (2026-12-14): q1/q2 are z1/z2's bytes in base 42, every character in the QR alphabet and legal in a
   fragment as it is; only the phone code holds them (js/ui/send-panel.js), and every reader takes them like z1 and z2. */
test('q2: every kit\'s z2 link, rewritten for the code, opens to the identical record; its alphabet is frozen and fragment-safe', async () => {
  const L = await fresh();
  const { ALNUM } = await import('../js/rules/qr.js');
  assert.equal(L.B42, '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*-./:', 'B42 is frozen: codes already scanned read by it');
  for (const ch of L.B42) { assert.ok(ALNUM.includes(ch), `${ch} is in the QR alphabet`); assert.equal(encodeURI('#' + ch), '#' + ch, `${ch} needs no escape in a fragment`); }
  for (const k of kits) {
    const json = JSON.stringify(k.rec), z = await L.packJson(json);
    if (!z.startsWith(L.PACKED2) && !z.startsWith(L.PACKED)) continue;
    const q = L.codeValue(z), bytes = Math.floor((z.length - 3) * 6 / 8);
    assert.ok(q.startsWith(z.startsWith(L.PACKED2) ? L.QR2 : L.QR1), k.f);
    assert.match(q.slice(3), /^[0-9A-Z$*\-./:]+$/, k.f);
    assert.equal(q.length - 3, Math.floor(bytes / 2) * 3 + (bytes % 2) * 2, `${k.f}: three characters for two bytes`);
    assert.ok(L.isPacked(q));
    assert.equal((await fresh()).unpackValue(q), json, `${k.f} opens to the same record`);
  }
  assert.equal(L.codeValue(oldEncode('{"placed":[]}')), null, 'a plain value has no code form');
});

test('q2: the boot unpacks a code\'s link to the plain form, keeping the other parameters; a damaged one is left as it came', async () => {
  const L = await fresh();
  const json = JSON.stringify(bigBuild()), q = L.codeValue(await L.packJson(json));
  const p = page('#build=' + q + '&look=1', '?ws=assemble&at=5.1');
  assert.equal(L.unpackAddress(p.loc, p.hist), true);
  assert.equal(p.writes[0], '/?ws=assemble&at=5.1#build=' + oldEncode(json) + '&look=1');
  for (const bad of [q.slice(0, -1), q.slice(0, -2) + 'aa', q.slice(0, 3) + ':::' + q.slice(6), q.slice(0, -40), q.slice(0, 3) + '%' + q.slice(4)]) {
    const d = page('#build=' + bad);
    assert.equal(L.unpackAddress(d.loc, d.hist), false, `left as it came: ${bad.slice(-12)}`);
    assert.deepEqual(d.writes, []);
    assert.throws(() => L.unpackValue(bad));
  }
});
