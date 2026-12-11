/* THE BAKED TOP LAYERS - js/skin-map.js, tools/skin-map.mjs, and what node can prove about them (2026-10-25).
 *
 * What the maps LOOK like is judged on screenshots (tools/skin-shots.mjs). What node can prove:
 *   1. the patch composes on three r185's real shader sources after the relief, the bed finish and the cover edge,
 *      every block once, its normal work after the finish's plain restore and before the lights read the normal
 *   2. the switch is a uniform shared with every clone; one program either way; a material without the finish refused
 *   3. the frame the GLSL derives from the build axis IS skinTangents(), which the shipping tool bakes against, and the
 *      Z channel's decode is the bake's encode
 *   4. the atlas packer: no overlaps, inside the atlas, the small atlas first, a scale only when nothing else fits
 *   5. the PNG codec round-trips byte for byte and refuses what the bake never writes
 *   6. a shipped map lands where the model has its skins: the EdgeLabel 2W-1H map against its GLB, with the mirrored
 *      and turned map as controls, the label window empty, the REMOVE tear-away tab along the window's lower edge
 *   7. main.js patches every finished material, stamps every template, syncs on the mount and the tier switch, the
 *      trial behind ?skinlines=on is gone, and the deploy stamps the module
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync, deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = (...p) => pathToFileURL(join(root, ...p)).href;
const THREE_URL = url('vendor', 'three', 'three.module.js');
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true } : n(s, c); }`));
const THREE = await import(THREE_URL);
const { applyLayerDetail } = await import(url('js', 'vendor', 'layer-detail.js'));
const BF = await import(url('js', 'bed-finish.js'));
const CS = await import(url('js', 'cover-seam.js'));
const SM = await import(url('js', 'skin-map.js'));
const G = await import(url('tools', 'lib', 'skin-geometry.mjs'));
const CHK = await import(url('tools', 'lib', 'skin-check.mjs'));

const resolveIncludes = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, name) => {
  const chunk = THREE.ShaderChunk[name];
  assert.ok(chunk !== undefined, `unknown chunk ${name}`);
  return resolveIncludes(chunk);
});
const shaderFor = (lib) => ({
  uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib[lib].uniforms),
  vertexShader: THREE.ShaderLib[lib].vertexShader,
  fragmentShader: THREE.ShaderLib[lib].fragmentShader,
});
const count = (s, needle) => s.split(needle).length - 1;
/* the viewer's whole chain for a cover tile: relief, bed finish, the edge, then the skin map */
const fullMaterial = (Ctor, bf, cs, sm, axis = [0, 1, 0]) => {
  const m = new Ctor();
  applyLayerDetail(m, { layerPitchMm: 0.2, tiltDeg: 22, pixelRatio: 1, printUp: new THREE.Vector3(...axis) });
  BF.applyBedFinish(m, { axis, uniforms: bf });
  CS.applyCoverSeam(m, { uniforms: cs });
  return SM.applySkinMap(m, { uniforms: sm });
};

/* ── 1. the patch on three's real sources ──────────────────────────────────────────────────── */

for (const [lib, Ctor] of [['physical', THREE.MeshPhysicalMaterial], ['standard', THREE.MeshStandardMaterial]]) {
  test(`${lib}: the skin map chains after the relief, the finish and the edge, every block once, in shader order`, () => {
    const bf = BF.createBedFinishUniforms(), cs = CS.createCoverSeamUniforms(), sm = SM.createSkinMapUniforms();
    const m = fullMaterial(Ctor, bf, cs, sm);
    const sh = shaderFor(lib);
    m.onBeforeCompile(sh, null);
    const vs = resolveIncludes(sh.vertexShader), fs = resolveIncludes(sh.fragmentShader);
    for (const [src, needle] of [[vs, 'attribute float aSkinId;'], [vs, 'vSkinId = aSkinId;'],
      [fs, 'if ( vSkinId > 0.5 && gBFTop > 0.0 && drewT < 0.5 ) {'], [fs, 'int idSM = int( vSkinId + 0.5 ) - 1;'],
      [fs, 'uniform sampler2D uSMAtlas;'], [fs, 'uniform sampler2D uSMTable;'],
      [fs, 'if ( uSMOn > 0.5 && uSMTier > 0.5 ) {'], [fs, 'textureGrad( uSMAtlas, uvSM'], [fs, 'texelFetch( uSMAtlas, ivec2( rSM.xy + floor( pxSM ) ), 0 )'],
      [fs, 'gBFContact = smoothstep( 0.82, 0.94'], [fs, 'float bandPx = max('], [vs, 'vObjPos = aBfMm;']]) {
      assert.equal(count(src, needle), 1, `${needle} appears ${count(src, needle)} times`);
    }
    assert.ok(fs.includes('ldApplic'), 'the relief block is missing - the chain dropped it');
    const at = (src, needle) => { const i = src.indexOf(needle); assert.ok(i >= 0, `${needle} not found`); return i; };
    const skinAt = at(fs, 'if ( uSMOn > 0.5 && uSMTier > 0.5 ) {');
    assert.ok(at(fs, 'gBFContact = smoothstep( 0.82, 0.94') < skinAt, 'the bed finish would undo the skin');
    assert.ok(at(fs, 'if ( uLLOn > 0.5 ) {') < skinAt, 'the layer lines run after the skin');
    assert.ok(at(fs, 'float bandPx = max(') < skinAt, 'the cover edge runs after the skin (both tilt the normal; the chain order puts the edge first)');
    assert.ok(skinAt < at(fs, 'material.diffuseColor = diffuseColor.rgb'), 'the lights read the normal before the skin');
    assert.ok(skinAt < at(fs, 'RE_Direct( directLight'), 'the direct light is gathered before the skin');
    /* the derivatives the LOD needs are taken in the uniform branch, before the per-fragment one */
    assert.ok(at(fs, 'vec2 dqxSM = dFdx( qSM ), dqySM = dFdy( qSM );') < at(fs, 'if ( vSkinId > 0.5 && gBFTop > 0.0 && drewT < 0.5 ) {'));
    assert.equal(sh.uniforms.uSMOn, sm.uSMOn, 'the skin uniforms were copied, not shared');
    assert.equal(sh.uniforms.uSMAtlas, sm.uSMAtlas);
    assert.match(m.customProgramCacheKey(), /\|ld\|bf1\|cs1\|sm1$/, 'the cache key does not carry all four patches');
    assert.equal(m.userData.skinMap, true);
  });
}

test('a material without the bed finish is refused, and a lost anchor throws', () => {
  assert.throws(() => SM.applySkinMap(new THREE.MeshStandardMaterial(), { uniforms: SM.createSkinMapUniforms() }), /no bed finish/);
  const bf = BF.createBedFinishUniforms();
  const m = BF.applyBedFinish(new THREE.MeshStandardMaterial(), { axis: [0, 1, 0], uniforms: bf });
  SM.applySkinMap(m, { uniforms: SM.createSkinMapUniforms() });
  const sh = shaderFor('standard');
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '');
  assert.throws(() => m.onBeforeCompile(sh, null), /skin map: lights_physical_fragment anchor/);
});

/* ── 2. the switch ─────────────────────────────────────────────────────────────────────────── */

test('the switch is a uniform: one program either way, clones share it, and the defaults are the pipeline\'s', () => {
  const sm = SM.createSkinMapUniforms();
  assert.equal(sm.uSMOn.value, 1);
  assert.equal(SM.createSkinMapUniforms({ on: false }).uSMOn.value, 0);
  assert.equal(sm.uSMTier.value, 0, 'a tier draws no map unless it says so');
  assert.equal(SM.createSkinMapUniforms({ tier: true }).uSMTier.value, 1);
  assert.equal(sm.uSMStrength.value, SM.SKIN_MAP.strength);
  assert.deepEqual([sm.uSMZLo.value, sm.uSMZHi.value], [...SM.SKIN_MAP.zToleranceMm]);
  assert.equal(sm.uSMAtlas.value, null, 'no atlas until a map loads');
  const m = fullMaterial(THREE.MeshStandardMaterial, BF.createBedFinishUniforms(), CS.createCoverSeamUniforms(), sm);
  const key = m.customProgramCacheKey();
  const clone = m.clone();
  for (const k of ['onBeforeCompile', 'customProgramCacheKey']) clone[k] = m[k];
  const sh = shaderFor('standard'); clone.onBeforeCompile(sh, null);
  sm.uSMOn.value = 0;
  assert.equal(sh.uniforms.uSMOn.value, 0, 'the clone did not follow the switch');
  assert.equal(m.customProgramCacheKey(), key, 'the switch changed the program');
  /* the Z tolerance is a layer and a bit: inside one layer accepted, two layers refused */
  assert.ok(SM.SKIN_MAP.zToleranceMm[0] >= 0.2 && SM.SKIN_MAP.zToleranceMm[1] <= 0.5);
});

/* AND COMPILE NOTHING OF IT (2026-12-11): a material made for a tier that draws no map carries the patch without its fragment
   block - measured about 0.36 s of a part program's compile on the A5000 - and a program key of its own, so a High program and
   a Very High one are never confused; the vertex half and the declarations stay, so a mesh's attributes are the same */
test('a material made for a tier that draws no map compiles without the block, and keys its program apart', () => {
  for (const [lib, Ctor] of [['physical', THREE.MeshPhysicalMaterial], ['standard', THREE.MeshStandardMaterial]]) {
    const make = (draw) => {
      const m = new Ctor();
      applyLayerDetail(m, { layerPitchMm: 0.2, tiltDeg: 22, pixelRatio: 1, printUp: new THREE.Vector3(0, 1, 0) });
      BF.applyBedFinish(m, { axis: [0, 1, 0], uniforms: BF.createBedFinishUniforms() });
      return draw === undefined ? SM.applySkinMap(m, { uniforms: SM.createSkinMapUniforms() }) : SM.applySkinMap(m, { uniforms: SM.createSkinMapUniforms(), draw });
    };
    const compiled = (m) => { const sh = shaderFor(lib); m.onBeforeCompile(sh, null); return { vs: resolveIncludes(sh.vertexShader), fs: resolveIncludes(sh.fragmentShader) }; };
    const off = compiled(make(false)), on = compiled(make(true)), dflt = compiled(make());
    assert.equal(count(off.fs, 'if ( uSMOn > 0.5 && uSMTier > 0.5 ) {'), 0, `${lib}: the block was compiled in for a tier that draws no map`);
    assert.equal(count(off.fs, 'texelFetch( uSMAtlas'), 0, `${lib}: an atlas read was left in`);
    assert.equal(count(on.fs, 'if ( uSMOn > 0.5 && uSMTier > 0.5 ) {'), 1, `${lib}: the drawing tier lost its block`);
    assert.equal(dflt.fs, on.fs, `${lib}: a caller that says nothing gets the block, as before`);
    for (const needle of ['attribute float aSkinId;', 'vSkinId = aSkinId;']) assert.equal(count(off.vs, needle), 1, `${lib}: ${needle} must stay: one attribute layout`);
    assert.equal(count(off.fs, 'uniform sampler2D uSMAtlas;'), 1, `${lib}: the declarations stay`);
    assert.ok(off.fs.includes('ldApplic') && off.fs.includes('gBFContact = smoothstep( 0.82, 0.94'), `${lib}: the rest of the chain went with the block`);
    assert.match(make(false).customProgramCacheKey(), /\|sm1x$/, `${lib}: a no-map program must key apart`);
    assert.match(make(true).customProgramCacheKey(), /\|sm1$/, `${lib}: the drawing program keeps its key`);
    assert.equal(make(false).userData.skinMapDraws, false);
    assert.equal(make(true).userData.skinMapDraws, true);
  }
});

/* ── 3. the frame and the Z decode ─────────────────────────────────────────────────────────── */

test('⚔ the GLSL frame is skinTangents(): the same two vectors from the same axis, on both sides', () => {
  const m = fullMaterial(THREE.MeshStandardMaterial, BF.createBedFinishUniforms(), CS.createCoverSeamUniforms(), SM.createSkinMapUniforms());
  const sh = shaderFor('standard'); m.onBeforeCompile(sh, null);
  const fs = resolveIncludes(sh.fragmentShader);
  /* the GLSL: t1 = axis x Y, or axis x X when the axis is along Y; t2 = axis x t1 - bed-finish.js's grain frame verbatim */
  assert.ok(fs.includes('vec3 t1SM = normalize( abs( axSM.y ) < 0.9 ? cross( axSM, vec3( 0.0, 1.0, 0.0 ) ) : cross( axSM, vec3( 1.0, 0.0, 0.0 ) ) );'));
  assert.ok(fs.includes('vec3 t2SM = cross( axSM, t1SM );'));
  assert.ok(fs.includes('vec3 u1 = normalize( abs( axPC.y ) < 0.9 ? cross( axPC, vec3( 0.0, 1.0, 0.0 ) ) : cross( axPC, vec3( 1.0, 0.0, 0.0 ) ) );'), 'the grain frame moved - keep the skin frame with it');
  assert.ok(fs.includes('vec2 qSM = vec2( dot( pSM, t1SM ), dot( pSM, t2SM ) );'));
  assert.ok(fs.includes('vec2 pxSM = ( qSM - fSM.xy ) * fSM.z;'));
  /* the JS, evaluated: the same cross products */
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const axis of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) {
    const [t1, t2] = SM.skinTangents(axis);
    const want1 = Math.abs(axis[1]) < 0.9 ? cross(axis, [0, 1, 0]) : cross(axis, [1, 0, 0]);
    assert.deepEqual(t1.map((v) => Math.round(v)), want1, `t1 for axis ${axis}`);
    assert.deepEqual(t2.map((v) => Math.round(v)), cross(axis, t1).map((v) => Math.round(v)), `t2 for axis ${axis}`);
    assert.ok(Math.abs(t1[0] * axis[0] + t1[1] * axis[1] + t1[2] * axis[2]) < 1e-12 && Math.abs(t2[0] * axis[0] + t2[1] * axis[1] + t2[2] * axis[2]) < 1e-12, 'a tangent is not perpendicular to the axis');
  }
  assert.deepEqual(SM.skinTangents([0, 0, 1]).map((v) => v.map(Math.round)), [[-1, 0, 0], [0, -1, 0]], 'the EdgeLabel frame (axis +Z): q = (-x, -y)');
  /* the Z channel: B,A hold the layer in 0.01 mm; the GLSL reads texels as byte / 255 */
  assert.ok(fs.includes('float zmmSM = ( zSM.b * 65280.0 + zSM.a * 255.0 ) * 0.01;'));
  for (const [hi, lo] of [[0, 0], [2, 148], [0, 80], [255, 255]]) {
    const glsl = ((hi / 255) * 65280 + (lo / 255) * 255) * 0.01;
    assert.ok(Math.abs(glsl - (hi * 256 + lo) / 100) < 1e-9, `z decode for bytes ${hi},${lo}`);
  }
  assert.ok(fs.includes('float wZSM = zmmSM > 0.0 ? 1.0 - smoothstep( uSMZLo, uSMZHi, abs( hSM - zmmSM ) ) : 0.0;'), 'the Z gate moved');
  assert.ok(fs.includes('float wSM = gBFTop * wZSM;'), 'the map is no longer weighted to top skins');
});

/* ── 4. the atlas ──────────────────────────────────────────────────────────────────────────── */

test('the packer: the small atlas first at full scale, no overlaps, gutters, a scale only when nothing fits', () => {
  /* the gutter is what keeps a minified map's mipmaps out of its neighbour: two texels at the coarsest useful level */
  assert.ok(SM.SKIN_MAP.gutterPx >= 2, `a ${SM.SKIN_MAP.gutterPx} px gutter lets the mipmaps bleed across maps`);
  const a = SM.packAtlas([{ id: 'a', w: 1413, h: 453 }, { id: 'b', w: 700, h: 450 }, { id: 'c', w: 1000, h: 1000 }]);
  assert.equal(a.size, 2048); assert.equal(a.scale, 1);
  const rects = [...a.rects.values()];
  const g = SM.SKIN_MAP.gutterPx;
  for (const r of rects) assert.ok(r.x >= g && r.y >= g && r.x + r.w + g <= a.size && r.y + r.h + g <= a.size, `rect ${JSON.stringify(r)} leaves the atlas or its gutter`);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const p = rects[i], q = rects[j];
    assert.ok(p.x + p.w + g <= q.x || q.x + q.w + g <= p.x || p.y + p.h + g <= q.y || q.y + q.h + g <= p.y, `rects ${i} and ${j} overlap or touch`);
  }
  assert.deepEqual(a.rects.get('c'), { x: g, y: g, w: 1000, h: 1000 }, 'the tallest map does not open the first shelf at the origin + gutter');
  const b = SM.packAtlas([{ id: 'x', w: 2000, h: 1500 }, { id: 'y', w: 2000, h: 1500 }]);
  assert.equal(b.size, 4096); assert.equal(b.scale, 1);
  const c = SM.packAtlas([{ id: 'x', w: 4000, h: 4000 }, { id: 'y', w: 4000, h: 4000 }]);
  assert.equal(c.size, 4096); assert.ok(c.scale < 1 && c.scale >= SM.SKIN_MAP.minScale, `scale ${c.scale}`);
  const r = c.rects.get('x'); assert.ok(r.w <= 4096 - 2 * g && r.h + c.rects.get('y').h + 4 * g <= 4096 || r.w + c.rects.get('y').w + 4 * g <= 4096);
  assert.equal(SM.packAtlas(Array.from({ length: 40 }, (_, i) => ({ id: i, w: 4000, h: 4000 }))), null, 'an impossible set must say so');
  assert.deepEqual(SM.packAtlas([]), { size: 2048, scale: 1, frontScale: 1, rects: new Map() });
});

test('⚔ the shrink falls first on what the front does not show: fronts whole while the rest can give, then the fronts too', () => {
  const g = SM.SKIN_MAP.gutterPx, min = SM.SKIN_MAP.minScale;
  const noOverlap = (p) => { const rects = [...p.rects.values()]; for (let i = 0; i < rects.length; i++) { const a = rects[i]; assert.ok(a.x >= g && a.y >= g && a.x + a.w + g <= p.size && a.y + a.h + g <= p.size, `rect ${JSON.stringify(a)} leaves the atlas`); for (let j = i + 1; j < rects.length; j++) { const b = rects[j]; assert.ok(a.x + a.w + g <= b.x || b.x + b.w + g <= a.x || a.y + a.h + g <= b.y || b.y + b.h + g <= a.y, `rects ${i} and ${j} overlap`); } } };
  const rest = (n, w = 2000, h = 700) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, w, h }));
  /* the control: the same maps with no front all take one scale, as they always did */
  const plain = SM.packAtlas([{ id: 'f', w: 2500, h: 600 }, ...rest(30)]);
  assert.ok(plain.scale < 1, `scale ${plain.scale}`);
  assert.equal(plain.rects.get('f').w, Math.round(2500 * plain.scale), 'with no front, every map takes the one scale');
  /* with a front: it stays whole, the rest shrink, and at least as far as they did */
  const p = SM.packAtlas([{ id: 'f', w: 2500, h: 600, front: true }, ...rest(30)]);
  assert.equal(p.frontScale, 1);
  assert.deepEqual([p.rects.get('f').w, p.rects.get('f').h], [2500, 600], 'the front was shrunk');
  assert.ok(p.scale <= plain.scale && p.scale >= min, `the rest ${p.scale}`);
  assert.equal(p.rects.get('r0').w, Math.round(2000 * p.scale));
  noOverlap(p);
  /* everything fits at 1: nothing shrinks, front or not */
  const fits = SM.packAtlas([{ id: 'f', w: 2500, h: 600, front: true }, ...rest(2)]);
  assert.deepEqual([fits.scale, fits.frontScale], [1, 1]);
  /* the rest all the way down to the floor, the fronts still whole: the floor is tried before a front gives anything */
  let atFloor = null;
  for (let n = 1; n < 400 && !atFloor; n++) { const t = SM.packAtlas([{ id: 'f', w: 2500, h: 600, front: true }, ...rest(n)]); if (t && t.scale === min) atFloor = t; }
  assert.ok(atFloor, 'no set reached the floor');
  assert.equal(atFloor.frontScale, 1, 'a front gave way while the rest could still reach the floor');
  noOverlap(atFloor);
  /* so many fronts they cannot stay whole with the rest at the floor: the rest at the floor, the fronts as large as fits, not straight to the floor */
  let q = null;
  for (let n = 1; n < 200 && !q; n++) { const t = SM.packAtlas([...Array.from({ length: n }, (_, i) => ({ id: `f${i}`, w: 2500, h: 600, front: true })), ...rest(10)]); if (t && t.frontScale < 1) q = t; }
  assert.ok(q, 'no set was crowded enough');
  assert.equal(q.scale, min);
  assert.ok(q.frontScale > min, `the fronts fell to ${q.frontScale}, past what fits`);
  assert.equal(q.rects.get('f0').w, Math.round(2500 * q.frontScale));
  noOverlap(q);
  /* and an impossible set still says so */
  assert.equal(SM.packAtlas(Array.from({ length: 40 }, (_, i) => ({ id: i, w: 4000, h: 4000, front: true }))), null);
});

test('a front is a faceplate whose last layer faces the room: not a face-down faceplate, not another part facing +Z', () => {
  assert.equal(SM.showsFront('Faceplate_EdgeLabel_4W-15H', [0, 0, 1]), true);
  assert.equal(SM.showsFront('Faceplate_ClassicPro_2W-1H', [0, 0, 1]), true);
  assert.equal(SM.showsFront('Label_EdgeLabel', [0, 0, 1]), true, 'a label prints back face down too');
  assert.equal(SM.showsFront('Faceplate_Chevron_4W-15H', [0, 0, -1]), false, 'its front is the first layer, its top map faces the drawer');
  assert.equal(SM.showsFront('Faceplate_Essential_1W-1H', [0, 0, -1]), false);
  assert.equal(SM.showsFront('BackCover_EdgeLabel_4W-15H', [0, 0, 1]), false, 'a back cover faces the drawer');
  assert.equal(SM.showsFront('Accent_EdgeLabel_4W-15H', [0, 0, -1]), false);
  assert.equal(SM.showsFront('DecorDrawer_185-4W-15H', [0, 1, 0]), false);
  assert.equal(SM.showsFront('Faceplate_EdgeLabel_4W-15H', undefined), false);
});

test('resampleMap averages the normal and keeps the nearest layer height', () => {
  const src = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) { src[4 * i] = i * 10; src[4 * i + 1] = 255 - i * 10; src[4 * i + 2] = 1; src[4 * i + 3] = i; }
  const out = SM.resampleMap(src, 4, 4, 2, 2);
  assert.equal(out.length, 16);
  /* top-left 2x2 block: R = mean(0,10,40,50) = 25, G = mean(255,245,215,205) = 230; B,A from the nearest texel (1,1) */
  assert.deepEqual([...out.slice(0, 4)], [25, 230, 1, 5]);
  assert.equal(SM.resampleMap(src, 4, 4, 4, 4), src, 'the same size must return the source itself');
  assert.deepEqual(SM.tableRows({ x: 4, y: 8, w: 100, h: 50 }, { q0: [-88.35, -55.85], pxPerMm: 8 }, 0.5), [[4, 8, 100, 50], [-88.35, -55.85, 4, 0]]);
});

/* ── 5. the codec ──────────────────────────────────────────────────────────────────────────── */

test('the PNG codec round-trips RGBA byte for byte, and refuses what the bake never writes', async () => {
  const w = 37, h = 11, rgba = new Uint8Array(w * h * 4);
  let s = 12345; for (let i = 0; i < rgba.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; rgba[i] = (s >> 8) & 255; }
  const png = SM.encodePng(rgba, w, h, (b) => deflateSync(b, { level: 9 }));
  assert.deepEqual([...png.slice(0, 8)], [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const back = await SM.decodePng(png, (b) => inflateSync(b));
  assert.equal(back.width, w); assert.equal(back.height, h);
  assert.deepEqual(back.data, rgba);
  /* a 16-bit PNG (what the browser would flatten) is refused rather than misread */
  const sixteen = Uint8Array.from(png); sixteen[24] = 16;
  await assert.rejects(() => SM.decodePng(sixteen, (b) => inflateSync(b)), /depth 16/);
  await assert.rejects(() => SM.decodePng(new Uint8Array([1, 2, 3]), (b) => inflateSync(b)), /not a PNG/);
});

/* ── 6. a shipped map lands where the model has its skins ──────────────────────────────────── */

const FIX = join(root, 'test', 'fixtures', 'skin');
const fixture = JSON.parse(readFileSync(join(FIX, 'Faceplate_EdgeLabel_2W-1H.json'), 'utf8'));

test('⚔ the EdgeLabel 2W-1H map: every visible skin agrees with the GLB, and a mirrored or turned map does not', async () => {
  const map = await SM.decodePng(readFileSync(join(FIX, fixture.file)), (b) => inflateSync(b));
  assert.deepEqual([map.width, map.height], fixture.size, 'the fixture PNG and its frame disagree on the size');
  assert.equal(fixture.pxPerMm, SM.SKIN_MAP.pxPerMm);
  assert.deepEqual(fixture.axis, [0, 0, 1], 'an EdgeLabel plate prints back-down: it grows along +Z');
  /* its layer heights are the bake's skin layers or nothing */
  const layers = new Set(fixture.skinLayersZ.map((z) => Math.round(z * 100)));
  const seen = new Map();
  for (let i = 0; i < map.data.length; i += 4) { const z = map.data[i + 2] * 256 + map.data[i + 3]; seen.set(z, (seen.get(z) || 0) + 1); }
  for (const z of seen.keys()) assert.ok(z === 0 || layers.has(z), `the map holds a layer height ${z / 100} mm the bake never laid`);
  assert.ok(seen.get(660) > 100000, 'the plate face (z 6.6) is not the map\'s largest skin');
  const glb = await G.readGlbTriangles(join(root, 'parts', '185', 'Faceplate_EdgeLabel_2W-1H.lib.glb'));
  const real = CHK.skinCoverage(glb, fixture.axis, map, fixture);
  assert.ok(real.samples > 50000, `only ${real.samples} samples`);
  assert.ok(real.rate >= 0.85, `the map agrees with the GLB's visible top skins on ${(real.rate * 100).toFixed(1)} % of their area`);
  assert.ok(real.hiddenMm2 > 2000, 'the internal faces under the raised band were not set aside');
  /* the plate's decorated front 4.5 mm above the bed plane and the raised band 2 mm proud of it: nearly all of both */
  for (const h of ['4.5', '6.5']) {
    const g = real.byHeight[h];
    assert.ok(g && g.area > 1500, `no visible skin at ${h} mm`);
    assert.ok(g.agree / g.area >= 0.9, `the skin at ${h} mm agrees on ${(g.agree / g.area * 100).toFixed(1)} % of its area`);
  }
  for (const flip of [[true, false], [false, true], [true, true]]) {
    const ctl = CHK.skinCoverage(glb, fixture.axis, map, fixture, { flip });
    assert.ok(ctl.rate <= real.rate - 0.2, `the map mirrored ${flip} still agrees on ${(ctl.rate * 100).toFixed(1)} % - the check cannot see a frame error`);
  }
});

test('⚔ the EdgeLabel 2W-1H top field: every visible skin agrees with the GLB, a mirrored one does not, and every pixel names a real row', async () => {
  const top = JSON.parse(readFileSync(join(FIX, 'Faceplate_EdgeLabel_2W-1H.top.json'), 'utf8'));
  const field = await SM.decodePng(readFileSync(join(FIX, top.file)), (b) => inflateSync(b));
  assert.deepEqual([field.width, field.height], top.size);
  for (let i = 0; i < field.data.length; i += 4) assert.ok(field.data[i + 3] <= top.rows.length, 'a pixel names a row the table does not have');
  assert.ok(top.rows.length <= SM.SKIN_MAP.topMaxRows, 'a row must fit a byte');
  for (const r of top.rows) {
    assert.equal(r.length, 10, 'n.x, n.y, spacing, phase, z, ring width, four bands');
    if (r[2] > 0) { assert.ok(Math.abs(Math.hypot(r[0], r[1]) - 1) < 1e-4, `a family's normal is not unit: ${r}`); assert.ok(r[2] > 0.3 && r[2] < 0.6, `spacing ${r[2]}`); assert.ok(r[3] >= 0 && r[3] < r[2] + 1e-6, `phase ${r[3]} of ${r[2]}`); }
    assert.ok(fixture.skinLayersZ.includes(r[4]), `a row at ${r[4]} mm, a height the bake never laid`);
  }
  const map = CHK.topAsZMap(field, top.rows);
  const glb = await G.readGlbTriangles(join(root, 'parts', '185', 'Faceplate_EdgeLabel_2W-1H.lib.glb'));
  const real = CHK.skinCoverage(glb, fixture.axis, map, top);
  assert.ok(real.rate >= 0.85, `the field agrees with the GLB's visible top skins on ${(real.rate * 100).toFixed(1)} % of their area`);
  for (const h of ['4.5', '6.5']) { const g = real.byHeight[h]; assert.ok(g && g.area > 1500 && g.agree / g.area >= 0.9, `the skin at ${h} mm: ${g && (g.agree / g.area * 100).toFixed(1)} %`); }
  for (const flip of [[true, false], [false, true], [true, true]]) {
    const ctl = CHK.skinCoverage(glb, fixture.axis, map, top, { flip });
    assert.ok(ctl.rate <= real.rate - 0.2, `mirrored ${flip} it still agrees on ${(ctl.rate * 100).toFixed(1)} %`);
  }
  assert.throws(() => CHK.topAsZMap({ width: 1, height: 1, data: Uint8Array.from([0, 0, 0, 5]) }, []), /names row 5 of 0/, 'a row off the table must be refused');
  /* one slice, so one set of heights: a field short of its bake's is refused, as the two drawers whose G-code lost its start would have been */
  assert.deepEqual(CHK.missingHeights(top.rows.map((r) => r[4]), fixture.skinLayersZ), [], 'the fixture\'s field lacks a height of its bake');
  assert.deepEqual(CHK.missingHeights([102.8, 106], [1.2, 2, 102.8, 106.0000001]), [1.2, 2], 'a floor lost from the field must show');
  assert.ok(readFileSync(join(root, 'tools', 'skin-map.mjs'), 'utf8').includes('const lost = missingHeights(v.heights, raw.skin_layers_z || []);\n    if (lost.length) {'), 'vector-top does not refuse a field short of its bake\'s heights');
});

test('the top-skin block: once, before the raster, which it stands in for; a pixel names a row, off its height stays plain, and it goes quiet before aliasing', () => {
  const bf = BF.createBedFinishUniforms(), cs = CS.createCoverSeamUniforms(), sm = SM.createSkinMapUniforms();
  const m = fullMaterial(THREE.MeshPhysicalMaterial, bf, cs, sm);
  const sh = shaderFor('physical'); m.onBeforeCompile(sh, null);
  const fs = resolveIncludes(sh.fragmentShader);
  assert.equal(count(fs, 'float drewT = 0.0;'), 1);
  assert.equal(sh.uniforms.uSMSurf, sm.uSMSurf, 'the surface table was copied, not shared');
  const at = (n) => { const i = fs.indexOf(n); assert.ok(i >= 0, `${n} not found`); return i; };
  assert.ok(at('if ( uSMOn > 0.5 && uSMTier > 0.5 ) {') < at('float drewT = 0.0;'), 'the block sits outside the Very High gate');
  assert.ok(at('vec2 dqxSM = dFdx( qSM ), dqySM = dFdy( qSM );') < at('float drewT = 0.0;'), 'the derivatives must be taken in the uniform branch');
  assert.ok(at('float drewT = 0.0;') < at('if ( vSkinId > 0.5 && gBFTop > 0.0 && drewT < 0.5 ) {'), 'the raster runs first and the vectors draw over it');
  const blk = fs.slice(at('float drewT = 0.0;'), at('if ( vSkinId > 0.5 && gBFTop > 0.0 && drewT < 0.5 ) {'));
  assert.ok(!/\btexture\(|dFdx|dFdy|fwidth/.test(blk), 'an implicit LOD or a derivative inside the per-fragment branch is undefined');
  assert.equal(count(blk, 'textureLod('), 0, 'a filtered read mixes the distances of two heights along every step in the part');
  assert.equal(count(blk, 'texelFetch( uSMAtlas'), 4, 'the four texels around the fragment');
  assert.match(blk, /if \( vSkinId > 0\.5 && gBFTop > 0\.0 && fqT < 0\.3 \) \{/, 'a far view should pay for the branch and no more');
  /* the row comes from the four nearest texels by height, or a diagonal outline reads as a staircase */
  assert.match(blk, /ivec4 rowsT = ivec4\( smRow\( t00 \), smRow\( t10 \), smRow\( t01 \), smRow\( t11 \) \);/);
  for (const c of ['x', 'y', 'z', 'w']) assert.ok(blk.includes(`if ( rowsT.${c} > 0 && abs( zsT.${c} - hT ) < uSMZHi && wAllT.${c} > bestT ) { rowT = rowsT.${c}; bestT = wAllT.${c}; }`), `texel ${c} is not a candidate`);
  assert.match(blk, /if \( rowT > 0 \) \{/);
  assert.match(blk, /float wZT = 1\.0 - smoothstep\( uSMZLo, uSMZHi, abs\( hT - zT\.x \) \);/, 'a fragment off its row\'s height must stay plain');
  /* the distance only from texels on that height */
  assert.match(blk, /vec4 eqT = vec4\( step\( abs\( zsT\.x - zT\.x \), 0\.01 \)/, 'a texel on another height must not read as this height');
  assert.match(blk, /vec4 loT = \( 1\.0 - eqT \) \* vec4\( step\( zsT\.x, zT\.x \)/, 'a texel just off the skin reads the outline above it');
  assert.ok(blk.includes('vec4 vT = eqT * ( vec4( t00.r, t10.r, t01.r, t11.r ) * 65280.0 + vec4( t00.g, t10.g, t01.g, t11.g ) * 255.0 ) * fT.w + loT * vec4( t00.b, t10.b, t01.b, t11.b ) * 3.1875 - mT;'), 'the distance is 16 bits on this height, the outline above is B, both in mm');
  assert.match(blk, /vec4 wT = mT \* wAllT;/);
  assert.match(blk, /ivec2 cellT = ivec2\( 3 \* \( iT % 256 \), iT \/ 256 \);/, 'the surface table is laid out in rows, so it cannot outgrow a texture');
  assert.match(blk, /int iT = firstT \+ rowT - 1;/, 'the row counts from the node\'s first, and row 0 means none');
  assert.ok(fs.includes('int smRow( vec4 t ) { return int( t.a * 255.0 + 0.5 ); }'), 'a row is read from A, unfiltered');
  assert.ok(fs.includes('if ( row <= 0 ) return -1000.0;'), 'no row must never match a height');
  assert.match(blk, /if \( fqT < 0\.5 \* max\( sT\.z, zT\.y \) \) \{/);
  assert.match(blk, /1\.0 - smoothstep\( 0\.25, 0\.5, fqT \/ sT\.z \)/, 'the infill does not fade before two pixels a line');
  assert.match(blk, /1\.0 - smoothstep\( 0\.25, 0\.5, fqT \/ zT\.y \)/, 'the perimeters do not fade before two pixels a bead');
  /* the bead's direction, from the shader's own lines: a straight field reads straight with any corner out, where a higher skin took it (Sol 01a19d3a) */
  const gLines = blk.slice(blk.indexOf('float pA_T'), blk.indexOf('float upT')).replace(/'|,\n|\n/g, ' ').replace(/float /g, 'const ').replace('vec2 gT = vec2( ', 'let gT = [ ').replace(' 0.0 );', ' 0.0 ];')
    .replace('vec2( vT.w - vT.x )', '[ vT.w - vT.x, vT.w - vT.x ]').replace('( vT.z - vT.y ) * vec2( -1.0, 1.0 )', '[ vT.y - vT.z, vT.z - vT.y ]');
  const dir = new Function('mT', 'vT', 'aT', `${gLines} return gT;`);
  const m4 = (x, y, z, w) => ({ x, y, z, w }), plane = (fx, fy) => 0.2 + 0.25 * fx + 0.1 * fy, v4 = m4(plane(0, 0), plane(1, 0), plane(0, 1), plane(1, 1));
  const near = (got, want, why) => assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) < 1e-9, `${why}: ${got}`);
  for (const [m, want, why] of [[m4(1, 1, 1, 1), [0.25, 0.1], 'all four'], [m4(1, 1, 1, 0), [0.25, 0.1], 'the upper right out'], [m4(1, 1, 0, 1), [0.25, 0.1], 'the upper left out'], [m4(1, 0, 1, 1), [0.25, 0.1], 'the lower right out'], [m4(0, 1, 1, 1), [0.25, 0.1], 'the lower left out'],
    [m4(1, 1, 0, 0), [0.25, 0], 'the lower pair'], [m4(0, 0, 1, 1), [0.25, 0], 'the upper pair'], [m4(1, 0, 1, 0), [0, 0.1], 'the left pair'], [m4(0, 1, 0, 1), [0, 0.1], 'the right pair'],
    [m4(1, 0, 0, 1), [0.35, 0.35], 'one diagonal'], [m4(0, 1, 1, 0), [0.15, -0.15], 'the other diagonal'], [m4(1, 0, 0, 0), [0, 0], 'one texel alone']]) near(dir(m, v4, { x: 0.8, y: 0.2 }), want, why);
  /* right at a cell's edge, a pair there still counts (Sol 01a19d3a, second turn) */
  near(dir(m4(1, 1, 1, 0), v4, { x: 0.5, y: 0.99995 }), [0.25, 0.1], 'the lower pair, at the upper edge');
  near(dir(m4(0, 0, 1, 1), v4, { x: 0.5, y: 0 }), [0.25, 0], 'the upper pair, at the lower edge');
  near(dir(m4(0, 1, 0, 1), v4, { x: 0, y: 0.5 }), [0, 0.1], 'the right pair, at the left edge');
  assert.match(blk, /\} else if \( sT\.z > 0\.0 \) \{/, 'a row with no family draws its bands and no infill');
  assert.ok(blk.includes(`( ${SM.SKIN_MAP.topCrownMm.toFixed(4)} * PI * sin( 6.2831853 * uT )`), 'the crown is the table\'s constant');
});

test('the top field\'s rows: rect, frame, first row and crown, all zero for a node without one; a surface\'s three texels', () => {
  assert.deepEqual(SM.topRows(null, null, 1, 0), [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const top = { q0: [-88, -28], pxPerMm: 4, sdfStepMm: 0.0125 };
  assert.deepEqual(SM.topRows({ x: 10, y: 20, w: 707, h: 227 }, top, 0.5, 42), [[10, 20, 707, 227], [-88, -28, 2, SM.SKIN_MAP.topStepMm], [42, 0, 0, 0]], 'the atlas px per mm follows the scale, the slot names its first row');
  assert.deepEqual(SM.surfaceRows([0.7071, -0.7071, 0.378, 0.12, 6.6, 0.45, 0.27, 0.69, 0, 0]), [[0.7071, -0.7071, 0.378, 0.12], [6.6, 0.45, 0, 0], [0.27, 0.69, 0, 0]]);
  assert.equal(SM.SKIN_MAP.surfaceCols, 3);
  /* the distance survives the atlas's shrink: a plane stays a plane, to a level or two, where a box of hi and lo bytes would be garbage */
  const w = 40, h = 30, src = new Uint8Array(w * h * 4), level = (x, y) => Math.round(((x + 0.5) + (y + 0.5)) * 0.01 / SM.SKIN_MAP.topStepMm);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, e = level(x, y); src[o] = e >> 8; src[o + 1] = e & 255; src[o + 2] = 9; src[o + 3] = 3; }
  assert.equal(SM.resampleField(src, w, h, w, h, 1), src, 'scale 1 must return the source itself');
  const out = SM.resampleField(src, w, h, 20, 15, 0.5);
  for (const [i, j] of [[3, 3], [10, 7], [15, 12]]) {
    const o = (j * 20 + i) * 4, got = out[o] * 256 + out[o + 1], x = (i + 0.5) * 2 - 0.5, y = (j + 0.5) * 2 - 0.5;
    assert.ok(Math.abs(got - ((x + 0.5) + (y + 0.5)) * 0.01 / SM.SKIN_MAP.topStepMm) < 3, `a plane's level at ${i},${j} is ${got}`);
    assert.deepEqual([out[o + 2], out[o + 3]], [9, 3], 'B and A come from the nearest texel');
  }
  /* a neighbour on another row does not pull the distance, whichever row the new texel lands on */
  const two = Uint8Array.from(src); for (let y = 0; y < h; y++) for (let x = 21; x < w; x++) { const o = (y * w + x) * 4; two[o] = 255; two[o + 1] = 255; two[o + 3] = 7; }
  const low = SM.resampleField(two, w, h, 30, 23, 0.75), oL = (5 * 30 + 15) * 4;   // between columns 20 and 21, nearer 20, and rows 6 and 7
  assert.equal(low[oL + 3], 3, 'the new texel takes its nearest row');
  assert.ok(Math.abs(low[oL] * 256 + low[oL + 1] - level(20, 6 + 5 / 6)) < 3, `the row 3 texel beside row 7 took its distance: ${low[oL] * 256 + low[oL + 1]}`);
  const high = SM.resampleField(two, w, h, 20, 15, 0.5), oH = (5 * 20 + 10) * 4;   // midway between them, so the higher column is the nearest
  assert.equal(high[oH + 3], 7, 'the new texel takes its nearest row');
  assert.equal(high[oH] * 256 + high[oH + 1], 65535, 'the row 7 texel beside row 3 took its distance');
  assert.ok(SM.SKIN_MAP.surfaceCols * SM.SKIN_MAP.surfacesPerRow <= 2048, 'the table\'s width must fit the smallest texture WebGL 2 allows');
  assert.equal(SM.SKIN_MAP.topCrownMm, SM.SKIN_MAP.firstCrownMm, 'one bead: at 0.06 the exact drawing read as corduroy (2026-11-02)');
});

/* a shrunk field read as the shader reads it (FIRST_BLOCK): pxF = q * pxPerMm * scale, nothing past the rectangle, kept a texel in from its edge, a texture's bilinear between texel centres. Plane
   fields at several angles through the near corner, the middle and the far corner of a real part's size, whose dw / w is not the scale. Only where a layer's perimeters are: 0 to 1.2 mm in from an
   outline, which lies 3 texels or more inside the field (skin_vector.py's margin of 1 mm around the extrusion's centres) (Joey 2026-11-02: waves on a Chevron) */
const bilinearAt = (read, x, y) => {
  const fx = x - 0.5, fy = y - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  return read(x0, y0) * (1 - ax) * (1 - ay) + read(x0 + 1, y0) * ax * (1 - ay) + read(x0, y0 + 1) * (1 - ax) * ay + read(x0 + 1, y0 + 1) * ax * ay;
};
function shrunkPlaneErrors(shrink, encode, decode) {
  const W = 705, H = 225, px = 4, worst = { dist: 0, dir: 0, dir45: 0, n: 0, clamped: 0 };
  for (const deg of [45, 30, 17, 0]) for (const [ax, ay] of [[8, 8], [W / 2, H / 2], [W - 8, H - 8]]) for (const s of [0.9, 0.81, 0.729, 0.5314, 0.387, 0.35]) {
    const c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180);
    const plane = (x, y) => 0.4 + ((x - ax) * c + (y - ay) * n) / px;     // x, y in source texel units, an edge's distance: 1 mm a mm
    const src = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) encode(src, (y * W + x) * 4, plane(x + 0.5, y + 0.5));
    const dw = Math.max(1, Math.round(W * s)), dh = Math.max(1, Math.round(H * s)), out = shrink(src, W, H, dw, dh, s);
    const read = (i, j) => decode(out, (Math.max(0, Math.min(dh - 1, j)) * dw + Math.max(0, Math.min(dw - 1, i))) * 4);
    const at = (u, v) => bilinearAt(read, u, v);
    for (let oy = -8; oy <= 8; oy += 0.37) for (let ox = -8; ox <= 8; ox += 0.37) {
      const x = ax + ox, y = ay + oy, want = plane(x, y), pX = x * s, pY = y * s;
      if (want <= 0 || want >= 1.2 || x < 3 || y < 3 || x > W - 3 || y > H - 3) continue;
      assert.ok(pX < dw && pY < dh, `a perimeter past the rectangle at scale ${s}: ${x}, ${y}`);
      const cx = Math.max(1, Math.min(dw - 1, pX)), cy = Math.max(1, Math.min(dh - 1, pY));
      if (cx !== pX || cy !== pY) worst.clamped++;
      const gx = at(cx + 0.5, cy) - at(cx - 0.5, cy), gy = at(cx, cy + 0.5) - at(cx, cy - 0.5);
      const dir = Math.abs(Math.atan2(gy * c - gx * n, gx * c + gy * n)) * 180 / Math.PI;
      worst.dist = Math.max(worst.dist, Math.abs(at(cx, cy) - want));
      worst.dir = Math.max(worst.dir, dir);
      if (deg === 45) worst.dir45 = Math.max(worst.dir45, dir);
      worst.n++;
    }
  }
  return worst;
}

test('⚔ a shrunk first-layer field reads true where the shader looks: the distance, the bead\'s direction, to the far corner', () => {
  const step = 0.0125;    // the shipped first-layer field's mm a level (tools/skin-map.mjs SDF_STEP)
  const r = shrunkPlaneErrors((src, w, h, dw, dh, s) => SM.resampleFirstField(src, w, h, dw, dh, s),
    (d, o, v) => { d[o] = Math.max(0, Math.min(255, Math.round((v + 1) / step))); d[o + 1] = 128; },
    (d, o) => d[o] * step - 1);
  assert.ok(r.n > 20000, `too few samples: ${r.n}`);
  assert.ok(r.dist < 0.015, `a band is ${r.dist} mm out of place; a ring is 0.5 wide`);
  assert.ok(r.dir45 < 2.5, `a perimeter bead's direction swings ${r.dir45} degrees along a Chevron's diagonal; the averaged read swung 11`);
  assert.ok(r.dir < 4, `a perimeter bead's direction swings ${r.dir} degrees; 8 bits rounded twice allow about 3.5 off 45 degrees`);
});

test('a shrunk first-layer field: scale 1 is the source, G stays flat, an island\'s phase and spacing come whole from the texel nearest where the shader looks', () => {
  const w = 40, h = 30, src = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; src[o] = 100 + x; src[o + 1] = 77; src[o + 2] = x < 21 ? 10 : 200; src[o + 3] = y < 7 ? 40 : 90; }
  assert.equal(SM.resampleFirstField(src, w, h, w, h, 1), src, 'scale 1 must return the source itself');
  const out = SM.resampleFirstField(src, w, h, 30, 23, 0.75);
  /* new column i looks at source column ( i + .5 ) / .75 - .5: 15 is 20.17, nearest 20; 16 is 21.5, nearest 22; new row 4 looks at row 5.5, nearest 6; row 5 at 6.83, nearest 7 */
  for (const [i, x] of [[15, 20.17], [16, 21.5], [29, 39]]) for (const [j, y] of [[4, 6], [5, 7]]) {
    const o = (j * 30 + i) * 4;
    assert.ok(Math.abs(out[o] - (100 + x)) <= 1, `R at column ${i} reads ${out[o]}, the source there is ${100 + x}`);
    assert.equal(out[o + 1], 128, 'G is flat, as the empty atlas');
    assert.deepEqual([out[o + 2], out[o + 3]], [x < 20.5 ? 10 : 200, y < 7 ? 40 : 90], `an island's bytes at ${i}, ${j} are averaged or taken from the wrong side`);
  }
});

test('⚔ a shrunk top field reads true where the shader looks, to the far corner', () => {
  const T = SM.SKIN_MAP.topStepMm;
  const r = shrunkPlaneErrors((src, w, h, dw, dh, s) => SM.resampleField(src, w, h, dw, dh, s),
    (d, o, v) => { const e = Math.max(0, Math.min(65535, Math.round((v + 1) / T))); d[o] = e >> 8; d[o + 1] = e & 255; d[o + 3] = 1; },
    (d, o) => (d[o] * 256 + d[o + 1]) * T - 1);
  assert.ok(r.n > 20000, `too few samples: ${r.n}`);
  assert.ok(r.dist < 0.001, `a band is ${r.dist} mm out of place`);
  assert.ok(r.dir < 0.3, `a perimeter bead's direction swings ${r.dir} degrees`);
});

test('⚔ the label window is empty, the plate around it is skin, and the REMOVE tab lies along the window\'s lower edge', async () => {
  /* the window from the GLB itself: the plate face's samples on a 1 mm grid; the empty cells that are interior (skin
     on every side, 3 mm away) are the window - the grip pockets open to the plate's edge and are not interior */
  const map = await SM.decodePng(readFileSync(join(FIX, fixture.file)), (b) => inflateSync(b));
  const glb = await G.readGlbTriangles(join(root, 'parts', '185', 'Faceplate_EdgeLabel_2W-1H.lib.glb'));
  const axis = fixture.axis, [t1, t2] = SM.skinTangents(axis);
  let hMin = Infinity, hMax = -Infinity;
  for (let i = 0; i < glb.positions.length; i += 3) { const h = glb.positions[i] * axis[0] + glb.positions[i + 1] * axis[1] + glb.positions[i + 2] * axis[2]; hMin = Math.min(hMin, h); hMax = Math.max(hMax, h); }
  const tris = CHK.topTriangles(glb, axis);
  const s = G.surfaceSamples(glb.positions, tris, 0.5);
  const q = (p) => [p[0] * t1[0] + p[1] * t1[1] + p[2] * t1[2], p[0] * t2[0] + p[1] * t2[1] + p[2] * t2[2]];
  /* the plate's front: the top skin with the most area (4.5 mm above the bed plane; the raised band is 2 mm proud) */
  const area = {};
  for (let i = 0; i < s.length; i += 4) { const h = (s[i] * axis[0] + s[i + 1] * axis[1] + s[i + 2] * axis[2] - hMin).toFixed(1); area[h] = (area[h] || 0) + s[i + 3]; }
  const FACE_H = +Object.entries(area).sort((p, q) => q[1] - p[1])[0][0];
  assert.ok(Math.abs(FACE_H - 4.5) < 0.2, `the largest top skin is at ${FACE_H} mm`);
  const cells = new Map(); let qlo = [Infinity, Infinity], qhi = [-Infinity, -Infinity];
  for (let i = 0; i < s.length; i += 4) {
    const p = [s[i], s[i + 1], s[i + 2]];
    const h = p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2] - hMin;
    if (Math.abs(h - FACE_H) > 0.3) continue;
    const qq = q(p);
    qlo = [Math.min(qlo[0], qq[0]), Math.min(qlo[1], qq[1])]; qhi = [Math.max(qhi[0], qq[0]), Math.max(qhi[1], qq[1])];
    cells.set(`${Math.floor(qq[0])},${Math.floor(qq[1])}`, true);
  }
  const filled = (x, y) => cells.has(`${x},${y}`);
  /* the empty regions of the face's bounding box, 4-connected; one that reaches the box's border is a notch or the
     grip (open to an edge), one that does not is a hole; the largest hole is the label window */
  const X0 = Math.floor(qlo[0]), X1 = Math.floor(qhi[0]), Y0 = Math.floor(qlo[1]), Y1 = Math.floor(qhi[1]);
  const seen = new Set();
  const holes = [];
  for (let sx = X0; sx <= X1; sx++) for (let sy = Y0; sy <= Y1; sy++) {
    if (filled(sx, sy) || seen.has(`${sx},${sy}`)) continue;
    const region = [], stack = [[sx, sy]]; let border = false;
    seen.add(`${sx},${sy}`);
    while (stack.length) {
      const [x, y] = stack.pop();
      region.push([x, y]);
      if (x === X0 || x === X1 || y === Y0 || y === Y1) border = true;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < X0 || nx > X1 || ny < Y0 || ny > Y1 || filled(nx, ny) || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`); stack.push([nx, ny]);
      }
    }
    if (!border) holes.push(region);
  }
  holes.sort((p, q) => q.length - p.length);
  assert.ok(holes.length && holes[0].length > 800, `the largest hole in the plate face is ${holes.length ? holes[0].length : 0} cells - the window was not found`);
  const interior = holes[0];
  const wx = interior.map((c) => c[0]), wy = interior.map((c) => c[1]);
  const win = { x0: Math.min(...wx), x1: Math.max(...wx) + 1, y0: Math.min(...wy), y1: Math.max(...wy) + 1 };
  /* the opening in the plate's face: narrower than the 57 x 27 mm label that slides down behind it (vault
     measurements.md), measured here from the GLB on 1 mm cells: 50 x 24 */
  assert.ok(win.x1 - win.x0 >= 46 && win.x1 - win.x0 <= 58, `window width ${win.x1 - win.x0} mm`);
  assert.ok(win.y1 - win.y0 >= 20 && win.y1 - win.y0 <= 30, `window height ${win.y1 - win.y0} mm`);
  const zAt = (qq) => CHK.mapZAt(map, fixture, qq);
  const cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2;
  assert.equal(zAt([cx, cy]), 0, 'a bead in the middle of the label window');
  /* the plate around the opening is skin: its face at 4.6 mm, or the raised band at 6.6 mm just above the window */
  for (const qq of [[win.x0 - 3, cy], [win.x1 + 3, cy], [cx, win.y0 - 3], [cx, win.y1 + 3]]) {
    assert.ok(Math.abs(zAt(qq) - 4.6) < 0.01 || Math.abs(zAt(qq) - 6.6) < 0.01, `the plate beside the window at ${qq} reads z ${zAt(qq)}`);
  }
  /* the REMOVE tab: a thin top skin spanning the window along its authored -Y edge (q2 = -y for this axis, so the
     HIGHER q2 edge), a layer or two above the bed; nothing of the sort along the +Y edge */
  const along = (y) => { let n = 0, tab = 0; for (let x = win.x0 + 4; x < win.x1 - 4; x += 0.5) { n++; const z = zAt([x, y]); if (z > 0 && z < 3) tab++; } return tab / n; };
  const lower = along(win.y1 - 1.5), upper = along(win.y0 + 1.5);
  assert.ok(lower > 0.5, `the tear-away tab is missing along the window's lower edge (${(lower * 100).toFixed(0)} % of it carries low beads)`);
  assert.ok(upper < 0.1, `low beads along the window's upper edge (${(upper * 100).toFixed(0)} %) - the map is turned`);
  /* the normal's SIGN, end to end (the bake's gradient, the shipping tool's A-transpose, the encoding): the outermost
     perimeter bead's outer flank leans toward the opening, so just inside the plate at the window's left edge the
     normal's q1 component points +q1 (toward the window) and at the right edge -q1; a mirrored or inverted map fails here */
  const nAt = (qq) => { const u = Math.floor((qq[0] - fixture.q0[0]) * fixture.pxPerMm), v = Math.floor((qq[1] - fixture.q0[1]) * fixture.pxPerMm); const o = (v * map.width + u) * 4; return [map.data[o] / 127.5 - 1, map.data[o + 1] / 127.5 - 1]; };
  /* the opening's true edges, from the map: walk out from the centre to the first bead */
  const edge = (dir) => { for (let x = cx; Math.abs(x - cx) < 60; x += 0.05 * dir) if (zAt([x, cy]) > 0) return x; return assert.fail('no bead found beside the window'); };
  /* the mean of the normal's q1 over the bead's outer flank (the first 0.25 mm inside the edge: at 8 px/mm a single
     texel lands differently on the two sides), per row, leaning toward the window */
  const lean = (edgeX, dir, into) => { let n = 0, ok = 0; for (let y = cy - 6; y <= cy + 6; y += 0.5) { let m = 0, k = 0; for (let d = 0; d <= 0.25; d += 0.05) { m += nAt([edgeX + dir * d, y])[0]; k++; } m /= k; n++; if (Math.abs(m) > 0.08 && Math.sign(m) === into) ok++; } return ok / n; };
  const left = lean(edge(-1), -1, +1), right = lean(edge(+1), +1, -1);
  assert.ok(left > 0.6 && right > 0.6, `the perimeter bead's flank does not lean into the window (left ${(left * 100).toFixed(0)} %, right ${(right * 100).toFixed(0)} %): the normal's sign is wrong`);
  assert.ok(hMax - hMin > 24, 'the GLB is not the 24 mm deep EdgeLabel plate');
});

/* ── 6b. the normal's sign on a part whose frame is a quarter turn ───────────────────────── */

/* The outermost perimeter bead's outer flank slopes down and away from the part, so at the top skin's boundary the
   normal leans OUTWARD. The EdgeLabel's frame is a pure sign flip (its own transpose), so a shipping tool that applied
   the frame matrix instead of its transpose would ship that map unchanged; a cover tile's frame is a quarter turn, and
   there the error turns every normal half a turn - inward. Both fixtures, all four edges of the tile. */
const edgeLean = (map, frame, which, dir) => {
  const W = map.width, H = map.height;
  const z = (i, j) => (i < 0 || j < 0 || i >= W || j >= H) ? 0 : map.data[(j * W + i) * 4 + 2] * 256 + map.data[(j * W + i) * 4 + 3];
  const nrm = (i, j, c) => map.data[(j * W + i) * 4 + c] / 127.5 - 1;
  let lines = 0, ok = 0;
  for (let k = 1; k <= 12; k++) {
    const other = Math.floor((which === 'q1' ? H : W) * k / 13);
    const len = which === 'q1' ? W : H;
    let edge = -1;
    for (let s = 0; s < len; s++) { const idx = dir > 0 ? len - 1 - s : s; if ((which === 'q1' ? z(idx, other) : z(other, idx)) > 0) { edge = idx; break; } }
    if (edge < 0) continue;
    let m = 0;
    for (let d = 0; d < 2; d++) { const idx = edge - dir * d; m += which === 'q1' ? nrm(idx, other, 0) : nrm(other, idx, 1); }
    m /= 2; lines++;
    if (Math.abs(m) > 0.08 && Math.sign(m) === dir) ok++;
  }
  return lines ? ok / lines : 0;
};

for (const [name, edges] of [['Faceplate_EdgeLabel_2W-1H', [['q1', -1], ['q1', 1]]], ['CL-185-1W', [['q1', -1], ['q1', 1], ['q2', -1], ['q2', 1]]]]) {
  test(`⚔ ${name}: the outermost bead leans outward at every edge - the normal's sign survives the frame`, async () => {
    const fx = JSON.parse(readFileSync(join(FIX, name + '.json'), 'utf8'));
    const map = await SM.decodePng(readFileSync(join(FIX, fx.file)), (b) => inflateSync(b));
    assert.deepEqual([map.width, map.height], fx.size);
    for (const [which, dir] of edges) {
      const r = edgeLean(map, fx, which, dir);
      assert.ok(r >= 0.6, `${name} ${which} ${dir > 0 ? '+' : '-'} edge: the outer flank leans outward on ${(r * 100).toFixed(0)} % of the lines`);
    }
  });
}

/* ── 7. main.js, bed-finish.js and the deploy ──────────────────────────────────────────────── */

test('main.js patches every finished material, stamps every template, syncs on the mount and the tier switch; the trial is gone', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  assert.match(main, /import \{ SKIN_MAP, createSkinMapUniforms, applySkinMap, packAtlas, showsFront, resampleMap, resampleFirstField, resampleField, decodePng, tableRows, firstRows, topRows, surfaceRows \} from '\.\/skin-map\.js';/);
  /* a part with a top field fetches no raster map, keeps its front's size, and its rows land in the surface table */
  assert.match(main, /if \(!top\) \{\n\s*const r = await fetch\(base\(\) \+ entry\.file\);/, 'a part with a field still fetches its raster map');
  assert.ok(main.includes("...(s.top ? [{ id: n + '#top', w: s.top.w, h: s.top.h, front: s.front }] : [])"), 'a field does not keep a front\'s size');
  assert.ok(main.includes('topRows(rt, s.top && s.top.meta, scale, rt ? surfaces.length - s.top.meta.rows.length : 0)'), 'the slot does not name its first row');
  assert.ok(main.includes('skinU.uSMSurf.value = st.surf;'), 'the surface table does not reach the shader');
  assert.ok(main.includes('const td = resampleField(s.top.data, s.top.w, s.top.h, rt.w, rt.h, scale);'), 'a field\'s shrink must not average its high and low bytes');
  /* a field's shrink is read at the scale its row draws at, not its own rectangle's */
  assert.ok(main.includes('const fd = resampleFirstField(s.first.data, s.first.w, s.first.h, rf.w, rf.h, pack.scale);'), 'a first-layer field is shrunk as a picture again: waves on a Chevron');
  assert.ok(main.includes('firstRows(rf, s.first && s.first.meta, pack.scale)'), 'the first layer\'s row draws at another scale than its field was shrunk to');
  assert.match(main, /var skinU = createSkinMapUniforms\(\{ on: new URLSearchParams\(location\.search\)\.get\('skinmap'\) !== 'off', tier: !!QUALITY\[quality\]\.accum \}\);/);
  /* the block draws on the tier that accumulates, and every tier change says so: the mount and the stepping both come through applyQuality */
  assert.match(main, /function applyQuality\(name\) \{[\s\S]*?if \(skinU\) skinU\.uSMTier\.value = q\.accum \? 1 : 0;[\s\S]*?\n\}\nfunction setQuality/, 'a tier change does not reach the maps');
  assert.match(main, /return m\.userData && m\.userData\.bedFinish \? applySkinMap\(m, \{ uniforms: skinU, draw: skinDraws\(\) \}\) : m;/);
  /* a material is built with or without the block by the tier (skinDraws), and a tier change that flips it rebuilds them all */
  assert.match(main, /const skinDraws = \(\) => !!\(skinU && skinU\.uSMTier\.value > 0\.5\);/, 'the block follows something other than the tier');
  assert.match(main, /function syncRelief\(\) \{[\s\S]*?const want = reliefWanted\(\), skin = skinU \? skinDraws\(\) : null;[\s\S]*?if \(want === reliefApplied && skin === skinApplied\) return;[\s\S]*?purgePartMaterials\(\{ keepClones: true \}\);/, 'a tier change that turns the maps on or off does not rebuild the materials');
  assert.equal(count(main, 'applySkinMap('), 1, 'the map is applied somewhere the finish check does not cover');
  assert.equal(count(main, 'skinPatched(key, seamPatched(key, seeIntoPatched(key, newPartMaterial(key))))'), 2, 'a material site builds parts without the map');
  assert.match(main, /skinMaps\.adopt\(node, sceneRoot\);\s*\/\/[^\n]*\n\s*return sceneRoot;\n\}/, 'adoptTemplate does not hand every template to the atlas');
  assert.match(main, /applyQuality\(quality\);\n\s*skinMaps\.sync\(\);/, 'the mount does not sync the maps');
  assert.match(main, /function setQuality\(name, \{ user = false \} = \{\}\) \{\n\s*applyQuality\(name\);\n\s*skinMaps\.sync\(\);/, 'a tier switch does not sync the maps');
  assert.match(main, /skinMap: skinMaps,/, 'the debug hook lost the maps');
  /* a front keeps its size, and its own scale reaches the table: a row at another map's scale would lay its beads out of register */
  assert.ok(main.includes('front: showsFront(node, entry.axis), first, top });'), 'a loaded map does not say whether it shows the front');
  assert.ok(main.includes('[{ id: n, w: s.w, h: s.h, front: s.front }]'), 'the packer is not told which maps are fronts');
  assert.ok(main.includes('r = pack.rects.get(n), scale = s.front ? pack.frontScale : pack.scale;'), 'a front does not take its own scale');
  assert.ok(main.includes('const rows = tableRows(r, s, scale);'), 'the table does not carry the map\'s own scale');
  /* the attribute carries the slot PLUS ONE, so a mesh that never got it (it reads 0) draws no map: both sides pinned */
  assert.ok(main.includes('st.slots.set(n, slot); stamp(n, slot + 1); slot++;'), 'the template is not stamped with slot + 1');
  assert.ok(main.includes('for (const n of st.slots.keys()) stamp(n, 0);'), 'a repack does not clear the old slots to 0');
  /* the fetch waits for Very High: the gate reads the tier's accumulator flag, like the settle detail it draws in */
  assert.match(main, /const wanted = \(\) => skinU\.uSMOn\.value > 0\.5 && !!QUALITY\[quality\]\.accum;/);
  /* the atlas's empty space reads flat (R,G 128), or the mipmaps blend a -1 slope into every map's minified edge (Sol 01a174ad) */
  assert.ok(main.includes('new Uint32Array(st.atlasData.buffer).fill(0x00008080);'), 'the atlas is no longer cleared to a flat normal');
  assert.ok(!/skinlines|uSKOn|SKIN_LINES/.test(main), 'the ?skinlines=on trial is still wired');
  const bf = readFileSync(join(root, 'js', 'bed-finish.js'), 'utf8');
  assert.ok(!/SKIN_LINES|uSKOn|SKIN_BLOCK/.test(bf), 'bed-finish.js still carries the trial');
  assert.ok(bf.includes("'float gBFTop = 0.0;'"), 'gBFTop is gone - the skin map reads it');
  assert.ok(!('SKIN_LINES' in BF), 'bed-finish.js still exports SKIN_LINES');
  assert.ok(!('uSKOn' in BF.createBedFinishUniforms()), 'the finish uniforms still carry the trial');
});

test('the deploy stamps the new module, as the module-graph guard demands', () => {
  const yml = readFileSync(join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
  assert.ok(yml.includes(`sed -i "s|'./skin-map.js'|'./skin-map.js?v=$V'|" js/main.js`), 'no pages.yml stamping line for js/skin-map.js');
});

/* ── THE FIRST LAYER AS VECTORS (2026-10-28) ─────────────────────────────────────────────────── */

test('the first layer: a slicer line in G-code lands on a bead centre in the part frame, for every axis permutation', () => {
  /* every signed permutation A a frame can measure, with an offset: a point on a G-code line must give dot(n, q) - phase
     a whole multiple of the spacing in q, and a point half a pitch off must give a half */
  const fam = { angleDeg: 45, spacingMm: 0.4596, phaseMm: 0.1963 };
  const perms = [[[1, 0], [0, 1]], [[0, 1], [1, 0]], [[-1, 0], [0, 1]], [[0, -1], [1, 0]], [[1, 0], [0, -1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [-1, 0]]];
  const th = fam.angleDeg * Math.PI / 180, ng = [-Math.sin(th), Math.cos(th)], dg = [Math.cos(th), Math.sin(th)];
  for (const A of perms) {
    const c = [123.4, -56.7];
    const { n, spacing, phase } = SM.lineFamilyInPart(fam, A, c);
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-12, 'the normal stays unit');
    for (const k of [-3, 0, 7]) for (const t of [-20, 0, 35]) for (const half of [0, 0.5]) {
      const off = fam.phaseMm + (k + half) * fam.spacingMm;
      const g = [ng[0] * off + dg[0] * t, ng[1] * off + dg[1] * t];
      const dx = g[0] - c[0], dy = g[1] - c[1];
      const q = [A[0][0] * dx + A[0][1] * dy, A[1][0] * dx + A[1][1] * dy];   // q = A^T (g - c)
      const u = (n[0] * q[0] + n[1] * q[1] - phase) / spacing;
      assert.ok(Math.abs(u - Math.round(u - half) - half) < 1e-9, `A ${JSON.stringify(A)} k ${k} t ${t} half ${half}: u ${u}`);
    }
  }
});

test('the first layer\'s table rows: rect, frame, family, bands, ring - and all zero for a node without one', () => {
  assert.equal(SM.SKIN_MAP.tableCols, 10, '2 for the top map, 5 for the first layer, 3 for the top skins');
  assert.deepEqual(SM.firstRows(null, null, 1), [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const first = { q0: [-44.2, -28.45], pxPerMm: 4, sdfStepMm: 0.0125, n: [0.7071, -0.7071], spacing: 0.4596, phase: 0.408, bands: [0.279, 0.736], ringWidth: 0.5 };
  const rows = SM.firstRows({ x: 10, y: 20, w: 353, h: 116 }, first, 0.5);
  assert.deepEqual(rows[0], [10, 20, 353, 116]);
  assert.deepEqual(rows[1], [-44.2, -28.45, 2, 0.0125], 'the atlas px per mm follows the pack scale');
  assert.deepEqual(rows[2], [0.7071, -0.7071, 0.4596, 0.408]);
  assert.deepEqual(rows[3], [0.279, 0.736, 0, 0], 'unused bands read 0');
  assert.deepEqual(rows[4], [0.5, SM.SKIN_MAP.firstCrownMm, 0, 0]);
  assert.deepEqual(SM.firstRows({ x: 0, y: 0, w: 1, h: 1 }, { ...first, islands: 3 }, 1)[4], [0.5, SM.SKIN_MAP.firstCrownMm, 1, 0], 'the island flag');
  assert.equal(SM.SKIN_MAP.firstCrownMm, 0.03, 'Joey picked the subtle bead (2026-10-28)');
});

test('the first-layer block: once, on a bed face, smooth plate only, no implicit derivative in its branch, fades before aliasing', () => {
  const bf = BF.createBedFinishUniforms(), cs = CS.createCoverSeamUniforms(), sm = SM.createSkinMapUniforms();
  const m = fullMaterial(THREE.MeshPhysicalMaterial, bf, cs, sm);
  const sh = shaderFor('physical'); m.onBeforeCompile(sh, null);
  const fs = resolveIncludes(sh.fragmentShader);
  const blk = fs.slice(fs.indexOf('if ( vSkinId > 0.5 && gBFContact > 0.0 ) {'));
  assert.equal(count(fs, 'if ( vSkinId > 0.5 && gBFContact > 0.0 ) {'), 1);
  assert.ok(fs.indexOf('if ( uSMOn > 0.5 && uSMTier > 0.5 ) {') < fs.indexOf('if ( vSkinId > 0.5 && gBFContact > 0.0 ) {'), 'the block sits inside the Very High gate');
  assert.match(blk, /float wF = gBFContact \* \( 1\.0 - clamp\( uPC, 0\.0, 1\.0 \) \);/, 'a powder-coated face would draw beads its grain hides');
  const branch = blk.slice(0, blk.indexOf('normal = normalize( normal + ( normalize( vPCT1 ) * slF.x'));
  assert.ok(!/\btexture\(|dFdx|dFdy|fwidth/.test(branch), 'an implicit LOD or a derivative inside the per-fragment branch is undefined');
  assert.equal(count(branch, 'textureLod( uSMAtlas'), 5, 'the field and its four central taps, all at mip 0');
  assert.match(branch, /vec2 cF = rF\.xy \+ clamp\( pxF, vec2\( 1\.0 \), rF\.zw - 1\.0 \);/, 'the taps must stay inside the rectangle (Sol 01a183fd)');
  assert.match(branch, /else if \( eF\.z > 0\.5 \) spF = 0\.0;/, 'an island without a family would take the layer\'s, out of phase (Sol 01a183fd)');
  assert.match(branch, /float aI = 1\.0 - smoothstep\( 0\.25, 0\.5, fq \/ spF \);/, 'the infill does not fade before two pixels a line');
  /* an island's family is read unfiltered (a phase averaged across two islands is neither), and only where A names one */
  assert.match(branch, /vec4 tIF = texelFetch\( uSMAtlas, ivec2\( rF\.xy \+ floor\( clamp\( pxF, vec2\( 0\.0 \), rF\.zw - 1\.0 \) \) \), 0 \);/);
  assert.match(branch, /if \( tIF\.a > 0\.0 \) \{ spF = 0\.2000 \+ tIF\.a \* 255\.0 \* 0\.001500; phF = tIF\.b \* 255\.0 \/ 256\.0 \* spF; \}/);
  assert.match(branch, /float aR = 1\.0 - smoothstep\( 0\.25, 0\.5, fq \/ eF\.x \);/, 'the perimeters do not fade before two pixels a bead');
  /* the field's mm per level is the table's, so the bake's step and the shader's decode cannot disagree */
  assert.match(branch, /float sF = 255\.0 \* fF\.w;/);
});

test('an island\'s phase byte moves into the part frame like the layer\'s phase, as a fraction of its own spacing', () => {
  /* the byte the extraction writes for phase p at spacing s, carried with shift k, decodes to (p - k) mod s - the same move
     lineFamilyInPart makes for the layer's phase */
  for (const a of [140, 173, 191]) for (const p of [0.01, 0.2, 0.44]) for (const k of [-123.4, 0, 56.78]) {
    const s = SM.islandSpacing(a);
    if (p >= s) continue;
    const pb = Math.round(p / s * 256) % 256;
    const qb = SM.islandPhaseByte(pb, a, k);
    const want = (((pb / 256 * s - k) % s) + s) % s;
    const got = qb / 256 * s;
    const err = Math.min(Math.abs(got - want), s - Math.abs(got - want));
    assert.ok(err <= s / 256 + 1e-12, `a ${a} p ${p} k ${k}: ${got} against ${want}`);
  }
  assert.equal(SM.islandSpacing(0), 0, 'A = 0 names no island family');
  assert.equal(SM.islandPhaseByte(77, 0, 3), 0);
  assert.ok(Math.abs(SM.islandSpacing(173) - 0.4595) < 1e-9, 'the byte steps 0.0015 mm from 0.2');
});
