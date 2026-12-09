/* THE BUILD PLATE'S BED-SURFACE FINISH — js/bed-finish.js, and what node can prove about it.
 *
 * Node cannot compile GLSL or look at a frame, so what the finish DRAWS is checked in the browser
 * (the debug hook's `bedFinish.check()` and the readback views). What node can prove is everything
 * the picture silently depends on:
 *
 *   1. what a saved build MEANS - a stored plate is kept, a missing or unknown one reads as Powder
 *   2. the patch composes on three r185's REAL shader sources after the REAL vendored relief, with
 *      every anchor found exactly once and its block where the relief's work is already done
 *   3. Powder and Smooth are one program, Holographic another, and clones share the switch
 *   4. the per-part geometry the contact test reads
 *   5. the premise the in-shader tangents rest on, over every GLB the viewer ships
 *   6. the one print pose this feature added, the EdgeLabel accent's
 *   7. the handles' poses, keyed by handle style
 *   8. the cabinet doors' own pose, whatever family the faceplates are (2026-11-21)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { glbJson, worldSpans } from './lib/glb-spans.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = (...p) => pathToFileURL(join(root, ...p)).href;

/* The vendored relief imports the bare specifier 'three', which the browser resolves through the
   page's import map. Node has no import map, so map it to the same vendored file. Each test file
   runs in its own process, so this hook reaches no other suite. */
const THREE_URL = url('vendor', 'three', 'three.module.js');
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true } : n(s, c); }`));

const THREE = await import(THREE_URL);
const { applyLayerDetail, LAYER_DETAIL_DEFAULTS } = await import(url('js', 'vendor', 'layer-detail.js'));
const BF = await import(url('js', 'bed-finish.js'));
const { generateManifest, buildAxisForType, handlePoseKey, doorPoseKey, materialTypeOf, paletteKeyOf } = await import(url('js', 'generate.js'));
const { readGlbTriangles } = await import(url('tools', 'lib', 'skin-geometry.mjs'));

/* ── 1. what a saved build means ─────────────────────────────────────────────────────────── */

test('a stored plate is kept; a build that never stored one, or stored nonsense, reads as Powder', () => {
  assert.deepEqual([...BF.PLATE_FINISHES], ['powder', 'smooth', 'holographic'], 'the selector order moved');
  /* Joey 2026-09-14: Powder-coated is the default for EVERY build without a stored plate - new ones,
     and the links, sessions and files made before the field existed. One default, no legacy branch. */
  assert.equal(BF.DEFAULT_PLATE, 'powder');
  assert.equal('NEW_BUILD_PLATE' in BF, false, 'a separate new-build default came back');
  assert.equal('LEGACY_PLATE' in BF, false, 'a separate legacy reading came back');
  for (const f of BF.PLATE_FINISHES) assert.equal(BF.plateFinishOf({ buildPlate: f }), f);
  /* ⚠ an EXPLICIT Smooth must survive: it is the one stored value that differs from the default */
  assert.equal(BF.plateFinishOf({ buildPlate: 'smooth' }), 'smooth', 'a saved Smooth was overridden by the default');
  for (const b of [null, undefined, {}, { buildPlate: null }, { buildPlate: '' }, { buildPlate: 'carbon' },
    { buildPlate: 'Smooth' }, { buildPlate: true }, { buildPlate: {} }]) {
    assert.equal(BF.plateFinishOf(b), 'powder', `${JSON.stringify(b)} did not read as Powder`);
  }
});

test('Powder and Smooth differ only in a uniform; the settle hook moves only the fade window', () => {
  const u = BF.createBedFinishUniforms();
  assert.equal(BF.setBedFinish(u, 'powder'), 'powder');
  assert.equal(u.uPC.value, 1);
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.moving]);
  assert.equal(u.uBfHoloOp.value, 0);
  assert.equal(BF.setBedFinish(u, 'smooth'), 'smooth');
  assert.equal(u.uPC.value, 0);
  assert.equal(BF.setBedFinish(u, 'holographic'), 'holographic');
  assert.equal(u.uPC.value, 0);
  assert.equal(u.uBfHoloOp.value, BF.HOLO_OPACITY);
  assert.equal(BF.setBedFinish(u, 'nonsense'), 'powder', 'an unknown finish must fall back to the default');
  assert.equal(u.uPC.value, 1);
  BF.setBedFinish(u, 'powder', 'detail');
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.detail]);
  /* the Very High samples switch ONLY the representation: finish, holo and grain constants stay put */
  const before = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.value]));
  BF.setGrainRepresentation(u, 'moving');
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.moving]);
  BF.setGrainRepresentation(u, 'detail');
  const after = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.value]));
  assert.deepEqual(after, before, 'switching the representation touched something besides the fade window');
  BF.setGrainRepresentation(u, 'bogus');
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.moving],
    'an unknown representation must fall back to the folded (moving) grain');
  /* the approved grain itself, as the lab page configured it */
  assert.deepEqual({ ...BF.POWDER_GRAIN }, { cellMm: 0.25, fine: 0.7, tiltDeg: 28, rough: 0.15 });
  assert.equal(u.uPCCell.value, 0.25);
});

test('the settle switch turns the detail grain AND the layer lines on together, and off together', () => {
  const u = BF.createBedFinishUniforms();
  /* a fresh set draws no lines: every frame that is not a settle sample, on every tier */
  assert.equal(u.uLLOn.value, 0, 'the layer lines are on by default - every ordinary frame would draw them');
  BF.setBedFinish(u, 'smooth');
  const finishOnly = (s) => Object.fromEntries(Object.entries(s)
    .filter(([k]) => !['uPCFadeLo', 'uPCFadeHi', 'uLLOn', 'uLLPxRatio'].includes(k)).map(([k, v]) => [k, v.value]));
  const before = finishOnly(u);
  BF.setSettleDetail(u, true, 2);
  assert.equal(u.uLLOn.value, 1);
  assert.equal(u.uLLPxRatio.value, 2, 'the lines are sized in CSS px and did not get the pixel ratio');
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.detail]);
  BF.setSettleDetail(u, false);
  assert.equal(u.uLLOn.value, 0, 'switching the settle detail off left the lines on');
  assert.deepEqual([u.uPCFadeLo.value, u.uPCFadeHi.value], [...BF.POWDER_FADE.moving]);
  assert.deepEqual(finishOnly(u), before, 'the settle switch changed the finish or a constant');
  assert.equal(u.uPC.value, 0, 'a settle sample turned a Smooth plate into Powder');
  for (const bad of [0, -1, NaN, undefined, '2']) {
    BF.setSettleDetail(u, true, bad);
    assert.equal(u.uLLPxRatio.value, 2, `pixel ratio ${bad} was written`);
  }
});

test('the layer lines: Joey\'s 0.4 mm cap, and the numbers that must move with the relief', () => {
  /* Joey 2026-09-14, after the prototype page: "anything above 0.8mm looks kind of too big and crazy" */
  assert.equal(BF.LAYER_LINES.maxMm, 0.4);   // 0.8 until 2026-09-21: "these layer lines are just too huge"
  const u = BF.createBedFinishUniforms();
  assert.equal(u.uLLMaxMm.value, 0.4);
  /* the cap is a whole number of octaves above the pitch, so the shader's round-down is exact */
  assert.equal(Math.log2(BF.LAYER_LINES.maxMm / BF.LAYER_LINES.pitchMm) % 1, 0);
  /* the finest drawn spacing IS the relief's pitch - main.js passes it to the relief by name */
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  const pitch = Number((main.match(/const LAYER_PITCH_MM = ([\d.]+);/) || [])[1]);
  assert.equal(BF.LAYER_LINES.pitchMm, pitch, 'the lines and the relief disagree on the layer pitch - '
    + 'their lattices would drift apart and the hand-off would shift');
  /* the hand-off is the relief's own visibility ramp, which main.js does not override: it may READ the default (the
     Done scene's relief-by-distance rule hands the shader's cutoff to the scene, 2026-10-24) but never PASS its own
     (`cutoffPxPerLayer:` as an option), or the lines would need the same numbers */
  assert.deepEqual([...BF.LAYER_LINES.handoffPx],
    [LAYER_DETAIL_DEFAULTS.cutoffPxPerLayer, LAYER_DETAIL_DEFAULTS.fullDetailPxPerLayer]);
  assert.ok(!/\b(cutoffPxPerLayer|fullDetailPxPerLayer)\s*:/.test(main),
    'main.js now sets the relief\'s visibility thresholds - hand the lines the same numbers');
  assert.ok(/LAYER_DETAIL_DEFAULTS\.cutoffPxPerLayer/.test(main), 'the scene\'s rule reads the cutoff the shader uses, not a number of its own');
  assert.deepEqual([u.uLLHandLo.value, u.uLLHandHi.value], [...BF.LAYER_LINES.handoffPx]);
});

/* ── 2. the patch on three's real sources ────────────────────────────────────────────────── */

/* three resolves #include directives AFTER onBeforeCompile - the same regex, recursively */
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
const relief = (m, up) => applyLayerDetail(m, {
  layerPitchMm: 0.2, tiltDeg: 22, pixelRatio: 1, printUp: new THREE.Vector3(...up),
});
/* the viewer's own clone helper, verbatim in behaviour: own hooks only */
const cloneMaterial = (mat) => {
  const m = mat.clone();
  for (const k of ['onBeforeCompile', 'customProgramCacheKey']) {
    if (Object.prototype.hasOwnProperty.call(mat, k)) m[k] = mat[k];
  }
  return m;
};
const count = (s, needle) => s.split(needle).length - 1;

for (const [lib, Ctor] of [['physical', THREE.MeshPhysicalMaterial], ['standard', THREE.MeshStandardMaterial]]) {
  test(`${lib}: the finish chains after the relief, every block once, in shader order`, () => {
    const u = BF.createBedFinishUniforms();
    const m = new Ctor();
    relief(m, [0, 1, 0]);
    BF.applyBedFinish(m, { axis: [0, 1, 0], uniforms: u });

    const sh = shaderFor(lib);
    m.onBeforeCompile(sh, null);
    const vs = resolveIncludes(sh.vertexShader), fs = resolveIncludes(sh.fragmentShader);

    for (const [src, needle] of [[vs, 'vObjPos = aBfMm;'], [vs, 'attribute vec3 aBfMm;'],
      [vs, 'vLLh = dot( position, axV )'], [vs, 'varying float vLLh;'], [fs, 'varying float vLLh;'],
      [fs, 'gBFContact = smoothstep( 0.82, 0.94'], [fs, 'if ( uPC > 0.0 ) {'], [fs, 'vec2 pcDomeGrad( vec2 q )'],
      [fs, 'if ( uLLOn > 0.5 ) {'], [fs, 'if ( uBFDbg > 3.5 )'], [fs, 'if ( uBFDbg > 2.5 )']]) {
      assert.equal(count(src, needle), 1, `${needle} appears ${count(src, needle)} times`);
    }
    /* the relief really is there too - chaining did not discard it */
    assert.ok(fs.includes('ldApplic'), 'the relief block is missing - the chain dropped it');

    /* ORDER, in the shader three will compile: relief normal work -> the finish's plain restore and
       grain -> the layer lines -> the lights reading colour, normal and roughness -> the debug views */
    const at = (needle) => { const i = fs.indexOf(needle); assert.ok(i >= 0, `${needle} not found`); return i; };
    const reliefAt = at('float ldApplic');
    const contactAt = at('gBFContact = smoothstep( 0.82, 0.94');
    const grainAt = at('if ( uPC > 0.0 ) {');
    const linesAt = at('if ( uLLOn > 0.5 ) {');
    const lightsAt = at('material.roughness = max(');
    const diffuseAt = at('material.diffuseColor = diffuseColor.rgb');
    const debugAt = at('if ( uBFDbg > 2.5 )');
    assert.ok(reliefAt < contactAt, 'the finish runs before the relief it has to undo');
    assert.ok(contactAt < grainAt, 'the grain runs before the plain restore under it');
    assert.ok(grainAt < linesAt, 'the layer lines run before the contact weight and grain they read');
    assert.ok(linesAt < lightsAt && linesAt < diffuseAt,
      'the layer lines run after the lights have read the colour and normal they change');
    assert.ok(lightsAt < debugAt);
    /* the layer lines' vertex coordinate is written after the position attribute exists */
    assert.ok(vs.indexOf('vec3 transformed = vec3( position );') < vs.indexOf('vLLh = dot( position, axV )'));

    /* the uniforms: the SHARED set is the caller's object, the axis is the material's own */
    assert.equal(sh.uniforms.uPC, u.uPC, 'the finish uniforms were copied, not shared');
    assert.deepEqual(sh.uniforms.uAxis.value, [0, 1, 0]);
    assert.match(m.customProgramCacheKey(), /\|ld\|bf1$/, 'the cache key does not carry both patches');
    assert.ok(!('uBfHoloTex' in sh.uniforms), 'the profile program binds the plate map');
  });
}

test('holographic is a different program, and only it samples the plate map and gates clearcoat', () => {
  const u = BF.createBedFinishUniforms();
  const tex = { value: null };
  const plain = new THREE.MeshPhysicalMaterial();
  const holo = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
  BF.applyBedFinish(plain, { axis: [0, 1, 0], uniforms: u });
  BF.applyBedFinish(holo, { axis: [0, 1, 0], uniforms: u, holo: { texture: tex, roughness: 0.14 } });
  assert.notEqual(plain.customProgramCacheKey(), holo.customProgramCacheKey(),
    'two different shader sources share a cache key - three would hand one the other\'s program');

  const sh = shaderFor('physical');
  holo.onBeforeCompile(sh, null);
  const fs = resolveIncludes(sh.fragmentShader);
  assert.equal(count(fs, 'texture2D( uBfHoloTex, vBfUv )'), 1);
  assert.equal(sh.uniforms.uBfHoloTex, tex, 'the plate map is not the shared uniform object');
  assert.equal(sh.uniforms.uBfHoloRough.value, 0.14);
  const cc = fs.indexOf('material.clearcoat *= gBFContact;');
  assert.ok(cc > fs.indexOf('material.clearcoat = clearcoat;'),
    'the clearcoat gate runs before three sets material.clearcoat - it would be overwritten');
  /* the layer lines are in this program too, AFTER the pattern: the pattern's view-angle term must
     read the normal it read before the lines existed */
  assert.equal(count(fs, 'if ( uLLOn > 0.5 ) {'), 1, 'the holographic program lost the layer lines');
  assert.ok(fs.indexOf('texture2D( uBfHoloTex, vBfUv )') < fs.indexOf('if ( uLLOn > 0.5 ) {'),
    'the layer lines bend the normal before the holographic pattern reads it');
});

/* ── 2b. the layer lines sit on the relief's lattice ─────────────────────────────────────── */

test('⚔ a drawn seam lands on a relief valley: same coordinate, same bead convention', () => {
  /* Node cannot run the GLSL, so this pins the two conventions the alignment is derived from, on
     BOTH sides - an edit to either breaks it here rather than as bands that jump half a layer where
     the relief takes over. The pixels are checked in the browser. */
  const reliefSrc = readFileSync(join(root, 'js', 'vendor', 'layer-detail.js'), 'utf8');
  /* the relief's coordinate: raw position along its covector, at the scale modelMatrix gives it */
  assert.ok(reliefSrc.includes('float ldAxial = length( ( modelMatrix * vec4( normalize( uLDCovectorObj ), 0.0 ) ).xyz );'));
  assert.ok(reliefSrc.includes('vLDPhase = dot( position, ldCovObj );'));
  /* and its bead: crest at integer phase */
  assert.ok(reliefSrc.includes('ldShape += wn * sin( n * ldT );'));
  assert.ok(reliefSrc.includes('normal = normalize( ldN0 + ldAcross * ldSlope );'));

  const m = new THREE.MeshPhysicalMaterial();
  BF.applyBedFinish(m, { axis: [0, 1, 0], uniforms: BF.createBedFinishUniforms() });
  const sh = shaderFor('physical');
  m.onBeforeCompile(sh, null);
  const vs = resolveIncludes(sh.vertexShader), fs = resolveIncludes(sh.fragmentShader);
  assert.ok(vs.includes('vLLh = dot( position, axV ) * length( ( modelMatrix * vec4( axV, 0.0 ) ).xyz );'),
    'the lines no longer measure height the way the relief measures phase');
  assert.ok(fs.includes('float x = ( vLLh - 0.5 * uLLPitch ) / S;'), 'the seam moved off the half-integer phase');
  assert.ok(fs.includes('slopeLL += wO * sin( 6.2831853 * x ) * A;'));
  assert.ok(fs.includes('normal = normalize( normal - ( acLL / acLen ) * slopeLL'), 'the bead sign flipped');

  /* what those strings amount to, evaluated: at the true pitch the lines' bead IS the relief's, and
     every octave's seam is a relief valley (half-integer phase) */
  const p = BF.LAYER_LINES.pitchMm;
  for (let i = 0; i < 200; i++) {
    const h = (i * 0.137) % 7 - 3.5;
    const lines = -Math.sin(2 * Math.PI * ((h - 0.5 * p) / p));
    const relief = Math.sin(2 * Math.PI * (h / p));
    assert.ok(Math.abs(lines - relief) < 1e-9, `bead differs at h ${h}`);
  }
  for (const k of [0, 1, 2]) for (const m2 of [-3, 0, 5]) {
    const h = p * 0.5 + m2 * p * 2 ** k;                        // x = m2, an integer: a drawn seam
    const phase = h / p;
    assert.ok(Math.abs((phase % 1 + 1) % 1 - 0.5) < 1e-9, `octave ${k} seam at phase ${phase}`);
  }
});

test('⚔ the seam darkening averages to exactly zero, is darkest on the seam, and each harmonic is band-limited', () => {
  /* Review 01a0a0b7 (terra): the first version subtracted uLLWidth from a smoothstep seam whose tail
     d = |fract - 0.5| truncates once fpC > width/2 - mean 0.35312, not 0.35 - and band-limited only
     the fundamental while the seam's 2nd harmonic crossed the sampling limit inside the fade band. */
  const m = new THREE.MeshPhysicalMaterial();
  BF.applyBedFinish(m, { axis: [0, 1, 0], uniforms: BF.createBedFinishUniforms() });
  const sh = shaderFor('physical');
  m.onBeforeCompile(sh, null);
  const fs = resolveIncludes(sh.fragmentShader);
  for (const line of [
    'for ( int n = 1; n <= 4; n++ ) {',
    'float An = 1.0 - smoothstep( uLLBandLo, uLLBandHi, fn * fpC );',
    'if ( An <= 0.0 ) break;',
    'float fpS = max( fpC, 0.08 ) + pow( max( 0.02 - abs( fpC - 0.08 ), 0.0 ), 2.0 ) / 0.08;',
    'float bx = 3.14159265 * 2.0 * fn * fpS;',
    'float soft = bx < 1e-4 ? 1.0 : sin( bx ) / bx;',
    'albedoLL += wO * An * soft * ( 2.0 * sin( 3.14159265 * fn * uLLWidth ) / ( 3.14159265 * fn ) ) * cos( 6.2831853 * fn * x );',
  ]) assert.equal(count(fs, line), 1, `the seam series lost or duplicated: ${line}`);
  assert.ok(!/uLLWidth\s*\)\s*\*\s*A|seam\s*-\s*uLLWidth/.test(fs), 'a constant is subtracted from the seam again');

  /* the same series on the CPU, term for term */
  const [lo, hi] = BF.LAYER_LINES.bandCycles, w = BF.LAYER_LINES.width;
  assert.ok(lo < hi && hi < 0.5, 'the band must end below 0.5 cycles per px, or a drawn harmonic\'s softening changes sign');
  const smooth = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const floorS = (fpC) => Math.max(fpC, 0.08) + Math.max(0.02 - Math.abs(fpC - 0.08), 0) ** 2 / 0.08;
  /* the softness floor is C1 (review 01a0a0b7: a bare max() changes the softening rate abruptly while
     zooming), and it is exactly fpC from 0.10 up */
  for (const at of [0.06, 0.08, 0.1]) {
    const e = 1e-6, left = (floorS(at) - floorS(at - e)) / e, right = (floorS(at + e) - floorS(at)) / e;
    assert.ok(Math.abs(left - right) < 1e-3, `the softness floor has a kink at ${at}: ${left} vs ${right}`);
  }
  for (const f of [0.1, 0.15, 0.3]) assert.equal(floorS(f), f);
  const series = (x, fpC) => {
    let s = 0;
    for (let n = 1; n <= 4; n++) {
      const An = 1 - smooth(lo, hi, n * fpC);
      if (An <= 0) break;
      const bx = Math.PI * 2 * n * floorS(fpC);
      assert.ok(bx < Math.PI, `harmonic ${n} drawn at ${n * fpC} cycles/px with its softening past a zero`);
      s += An * (bx < 1e-4 ? 1 : Math.sin(bx) / bx) * (2 * Math.sin(Math.PI * n * w) / (Math.PI * n)) * Math.cos(2 * Math.PI * n * x);
    }
    return s;
  };
  for (let j = 1; j < 90; j++) {
    const fpC = j * 0.005, N = 2000;                     // every footprint up to the end of the band
    let sum = 0, best = -Infinity, bestX = 0;
    for (let i = 0; i < N; i++) {
      const x = -0.5 + i / N, v = series(x, fpC);
      sum += v;
      if (v > best) { best = v; bestX = x; }
    }
    assert.ok(Math.abs(sum / N) < 1e-9, `fpC ${fpC}: the darkening does not average to zero (${sum / N})`);
    assert.ok(Math.abs(bestX) < 1e-3, `fpC ${fpC}: the darkest point is at x ${bestX}, not on the seam (the bead valley)`);
    assert.ok(series(0.5, fpC) < 0, `fpC ${fpC}: midway between seams is not lighter than the mean`);
  }
  /* and past the band nothing is drawn at all */
  assert.equal(series(0.1, hi), 0);
});

/* ── 2c. who turns the settle detail on ──────────────────────────────────────────────────── */

test('⚔ only a jittered Very High sample turns the settle detail on, and it is always turned off', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  const start = main.indexOf('function accumFrame() {');
  assert.ok(start >= 0, 'accumFrame is gone');
  let i = main.indexOf('{', start), depth = 0, end = -1;
  for (; i < main.length; i++) {
    if (main[i] === '{') depth++;
    else if (main[i] === '}' && --depth === 0) { end = i; break; }
  }
  const fn = main.slice(start, end + 1);
  const ons = main.match(/setSettleDetail\([^)]*true/g) || [];
  assert.equal(ons.length, 1, `setSettleDetail(.., true) appears ${ons.length} times in main.js`);
  assert.match(fn, /if \(acc\.jitter\) setSettleDetail\(bedFinishU, true, renderer\.getPixelRatio\(\)\);/,
    'the settle detail is not gated on the jitter, or is not handed the pixel ratio');
  const on = fn.indexOf('setSettleDetail(bedFinishU, true');
  const render = fn.indexOf('renderer.render(scene, camera);', on);
  const fin = fn.indexOf('} finally {', on);
  const off = fn.indexOf('setSettleDetail(bedFinishU, false);', fin);
  assert.ok(on >= 0 && render > on && fin > render && off > fin,
    'the settle detail is not switched on before the sample render and off in its finally');
  assert.ok(!/uLLOn|uPCFadeLo|setGrainRepresentation/.test(main),
    'main.js writes a settle uniform directly - the one switch is setSettleDetail');
});

test('settleDetailIsOn reads the switch: on only with the grain detail AND the layer lines, off after setSettleDetail(false)', () => {
  const u = BF.createBedFinishUniforms();
  assert.equal(BF.settleDetailIsOn(u), false, 'a fresh set of uniforms draws no settle detail');
  BF.setSettleDetail(u, true, 2);
  assert.equal(BF.settleDetailIsOn(u), true);
  u.uLLOn.value = 0;
  assert.equal(BF.settleDetailIsOn(u), false, 'layer lines off is not the settle detail');
  BF.setSettleDetail(u, true, 2); BF.setGrainRepresentation(u, 'moving');
  assert.equal(BF.settleDetailIsOn(u), false, 'the folded grain is not the settle detail');
  BF.setSettleDetail(u, false);
  assert.equal(BF.settleDetailIsOn(u), false);
});

test('a clone carries the finish and SHARES the switch, so highlights and tiles follow it', () => {
  const u = BF.createBedFinishUniforms();
  const m = new THREE.MeshPhysicalMaterial();
  relief(m, [0, 0, -1]);
  BF.applyBedFinish(m, { axis: [0, 0, -1], uniforms: u });
  const c = cloneMaterial(m);
  assert.equal(c.customProgramCacheKey(), m.customProgramCacheKey(), 'a clone resolves to another program');
  const sh = shaderFor('physical');
  c.onBeforeCompile(sh, null);
  BF.setBedFinish(u, 'powder');
  assert.equal(sh.uniforms.uPC.value, 1, 'the clone did not see the finish change');
  BF.setBedFinish(u, 'smooth');
  assert.equal(sh.uniforms.uPC.value, 0);
  assert.equal(c.userData.bedFinish, 'profile');
});

test('a patch that lost an anchor THROWS - it never renders plain and passes for a result', () => {
  const m = new THREE.MeshPhysicalMaterial();
  BF.applyBedFinish(m, { axis: [0, 1, 0], uniforms: BF.createBedFinishUniforms() });
  const sh = shaderFor('physical');
  sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '');
  assert.throws(() => m.onBeforeCompile(sh, null), /emissivemap_fragment/);
  const twice = shaderFor('physical');
  twice.fragmentShader = twice.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n#include <emissivemap_fragment>');
  assert.throws(() => m.onBeforeCompile(twice, null), /found on 2 lines/);
});

/* ── 4. the per-part geometry ────────────────────────────────────────────────────────────── */

test('the bed plane passes through height 0 along the axis, over ALL of a part\'s meshes', () => {
  /* two meshes of one part printed face-down along -Z: the front plate at z 5..7 and a raised
     strip whose top is the lowest plane at z = 9 (face-down: highest z is on the bed) */
  const a = new Float32Array([0, 0, 5, 10, 0, 5, 0, 20, 7]);
  const b = new Float32Array([2, 2, 9, 8, 2, 9, 2, 18, 8]);
  const axis = [0, 0, -1];
  const { mm, uv, hMin } = BF.bedFaceAttributes([a, b], axis);
  assert.equal(hMin, -9);
  const height = (arr, k) => -arr[3 * k + 2] + 0;        // dot(p, axis); + 0 turns -0 into 0
  assert.equal(height(mm[1], 0), 0, 'the strip top is not at height 0');
  assert.equal(height(mm[0], 0), 4, 'the recessed plate is not 4 mm up');
  assert.equal(mm[0][0], 0, 'the in-plane coordinates moved');
  /* the pattern spans the PART (x 0..10, y 0..20) at ONE scale, its longer side (20 mm): a long,
     low part must not stretch the pattern into streaks */
  const near = (got, want) => got.every((v, i) => Math.abs(v - want[i]) < 1e-6);
  assert.ok(near([...uv[0].slice(0, 4)], [0, 0, 0.5, 0]), `plate uv ${[...uv[0].slice(0, 4)]}`);
  assert.ok(near([...uv[1].slice(0, 2)], [0.1, 0.1]), `strip uv ${[...uv[1].slice(0, 2)]}`);
  assert.ok(near([...uv[0].slice(4, 6)], [0, 1]), 'the longer side does not span 0..1');
});

test('an axis that is not a signed unit axis is refused, not approximated', () => {
  const p = [new Float32Array([0, 0, 0, 1, 1, 1, 2, 0, 1])];
  for (const bad of [[0, 0.7071, 0.7071], [0, 0, 0], [0, 2, 0], [1, 0, 1e-3]]) {
    assert.throws(() => BF.bedFaceAttributes(p, bad), /signed unit axis/, JSON.stringify(bad));
  }
  assert.throws(() => BF.applyBedFinish(new THREE.MeshPhysicalMaterial(), { axis: [0, 0, 0], uniforms: {} }), /zero axis/);
});

/* ── 5. the premise of the in-shader tangents ────────────────────────────────────────────── */

/* The lab transformed the grain tangents into each MESH's frame; the viewer derives them from the
   part-frame axis once per material. The two agree exactly while no mesh sits under a rotated or
   non-uniformly scaled node - so that is what is asserted, over every file the viewer loads. */
const nodeIsRigidScale = (n) => {
  if (n.matrix) return false;
  const r = n.rotation;
  if (r && !(Math.abs(r[0]) < 1e-9 && Math.abs(r[1]) < 1e-9 && Math.abs(r[2]) < 1e-9 && Math.abs(Math.abs(r[3]) - 1) < 1e-9)) return false;
  const s = n.scale;
  if (s && !(Math.abs(s[0] - s[1]) <= 1e-9 * Math.abs(s[0]) && Math.abs(s[0] - s[2]) <= 1e-9 * Math.abs(s[0]))) return false;
  return true;
};

test('⚠ no shipped GLB puts a mesh under a rotated or non-uniformly scaled node', () => {
  const pools = join(root, 'parts');
  const bad = [];
  let files = 0, nodes = 0;
  for (const coll of readdirSync(pools)) {
    for (const f of readdirSync(join(pools, coll))) {
      if (!f.endsWith('.lib.glb')) continue;
      files += 1;
      for (const n of glbJson(join(pools, coll, f)).nodes || []) {
        nodes += 1;
        if (!nodeIsRigidScale(n)) bad.push(`${coll}/${f}: ${JSON.stringify({ r: n.rotation, s: n.scale, m: !!n.matrix })}`);
      }
    }
  }
  assert.ok(files > 1000 && nodes >= files, `only ${files} files / ${nodes} nodes read - the sweep is broken`);
  assert.deepEqual(bad, [],
    'a part file carries a node rotation or non-uniform scale. The bed finish derives its grain '
    + 'tangents from the part-frame build axis, which equals the mesh frame only without one - '
    + 'pass per-mesh tangents (the lab did) before shipping this file.');
});

test('and the premise check has teeth', () => {
  assert.equal(nodeIsRigidScale({ rotation: [0, 0.7071068, 0, 0.7071068] }), false);
  assert.equal(nodeIsRigidScale({ scale: [1, 1, 2] }), false);
  assert.equal(nodeIsRigidScale({ matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }), false);
  assert.equal(nodeIsRigidScale({ translation: [0, 13.9, 0], scale: [43.5, 43.5, 43.5] }), true);
});

/* ── 6. the accent pose, and who is eligible ────────────────────────────────────────────── */

test('the EdgeLabel accent prints face-down: axis -Z, and along it the accent measures its thickness', () => {
  assert.deepEqual(buildAxisForType('Accent', 'edgelabel'), [0, 0, -1]);
  assert.deepEqual(buildAxisForType('Accent', 'classicpro'), [0, 0, -1], 'the shared accent grows differently per family');
  for (const size of ['1W-1H', '4W-2H']) {
    const [x, y, z] = worldSpans(join(root, 'parts', '185', `Accent_EdgeLabel_${size}.lib.glb`));
    /* a flat panel: its thinnest extent is along the declared axis. Declaring +Y instead (every
       case and drawer) would put its height there. */
    assert.ok(z < x && z < y, `Accent ${size} spans ${[x, y, z].map((v) => v.toFixed(2))} - Z is not its thickness`);
  }
});

test('on the starter kit dressed as EdgeLabel, only QuickLock and Magnet stay plain', () => {
  const kit = JSON.parse(readFileSync(join(root, 'builds', '185-tabletop-2w2h.json'), 'utf8'));
  const gen = generateManifest({ ...kit.build, faceStyle: 'edgelabel', backCover: true });
  assert.ok(gen.manifest, (gen.errors || []).join('; '));
  const types = [...new Set(gen.manifest.parts.map((p) => p.type))].sort();
  const plain = types.filter((t) => !buildAxisForType(t, 'edgelabel'));
  /* the lab's finding on the same build (2026-09-14): QuickLock is a chiral pair, and Magnet and
     Label had no confirmed print pose. Joey confirmed the EdgeLabel label on 2026-09-21 ("printed with
     their backside facing down"), so it left this list by decision. A new type landing in either list is a
     decision to make, not a number to update. */
  assert.deepEqual(plain, ['Magnet', 'QuickLock']);
  for (const t of ['Accent', 'BackCover', 'Case', 'CoverL', 'CoverU', 'Drawer', 'Faceplate', 'Label']) {
    assert.ok(types.includes(t) && buildAxisForType(t, 'edgelabel'), `${t} is not finished on this build`);
  }
});

/* ── 7. the Deco handle pose, keyed by handle FAMILY ────────────────────────────────────── */

test('the Deco handle prints top-down: axis -Y, and along it the handle measures its height', () => {
  /* Joey 2026-09-14: "the side facing up, that side prints face-down on the build plate". */
  assert.deepEqual(buildAxisForType('Handle', null, 'deco'), [0, -1, 0]);
  /* one material type serves every handle style, and only Deco and BlockBar B have a confirmed pose */
  for (const key of ['blockbar', 'blockbar_a', 'blockbar_c', 'blockbar_d', 'blockbar_e', 'blockbar_f', 'crystal', 'crystal_a', 'crystal_b', null, undefined]) {
    assert.equal(buildAxisForType('Handle', 'essential', key), null, `a ${key} handle has no confirmed pose`);
  }
  const [x, y, z] = worldSpans(join(root, 'parts', '185', 'Handle_Deco.lib.glb'));
  /* generate.js HANDLE_STYLES.deco h 9, the height it is centred on the plate by. Declaring its depth
     axis would put 24 here, its width 75. */
  assert.ok(Math.abs(y - 9) < 0.5 && y < z && y < x,
    `Handle_Deco spans ${[x, y, z].map((v) => v.toFixed(2))} - Y is not its 9 mm height`);
});

test('BlockBar B prints front face down: axis -Z, and along it the handle measures its depth, its mounting face last', () => {
  /* Joey 2026-11-01: "Orient blockbar B front face down". */
  assert.deepEqual(buildAxisForType('Handle', null, 'blockbar_b'), [0, 0, -1]);
  const [x, y, z] = worldSpans(join(root, 'parts', '185', 'Handle_BlockBar_B.lib.glb'));
  /* generate.js HANDLE_VARIANTS: h 9, d 27, and the deepest handle there is */
  assert.ok(Math.abs(z - 27) < 0.5 && z > y && z < x, `Handle_BlockBar_B spans ${[x, y, z].map((v) => v.toFixed(2))} - Z is not its 27 mm depth`);
});

test('on the starter kit dressed as Essential with Deco handles, the handle is finished and only QuickLock, Magnet and Screw stay plain', () => {
  const kit = JSON.parse(readFileSync(join(root, 'builds', '185-tabletop-2w2h.json'), 'utf8'));
  const gen = generateManifest({ ...kit.build, faceStyle: 'essential', handleStyle: 'deco' });
  assert.ok(gen.manifest, (gen.errors || []).join('; '));
  const types = [...new Set(gen.manifest.parts.map((p) => p.type))].sort();
  assert.ok(types.includes('Handle'), 'this build has no handle to test');
  assert.deepEqual(types.filter((t) => !buildAxisForType(t, 'essential', 'deco')), ['Magnet', 'QuickLock', 'Screw']);
});

test('main.js reads the handle\'s pose key from the node name for every handle style, and both axis readers pass it', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  /* from `needle` to the end of its statement, brackets balanced - CALLED below, not text-matched */
  const take = (needle) => {
    const start = main.indexOf(needle);
    assert.ok(start >= 0, `main.js has no "${needle}" - if it was renamed, update this test rather than deleting it`);
    let depth = 0;
    for (let i = start; i < main.length; i++) {
      const c = main[i];
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth--;
      else if (c === ';' && depth === 0) return main.slice(start, i + 1);
    }
    return assert.fail(`unterminated "${needle}"`);
  };
  const styles = new Function(take('const HANDLE_STYLES =') + '\nreturn HANDLE_STYLES;')();
  assert.ok(styles.length >= 9, `only ${styles.length} handle styles read`);
  for (const s of styles) assert.ok(handlePoseKey(s.node) === s.planner || handlePoseKey(s.node).startsWith(s.planner + '_'), `${s.node} reads as ${handlePoseKey(s.node)}`);
  assert.equal(new Set(styles.map((s) => handlePoseKey(s.node))).size, styles.length, 'one key a style: a pose given for one is not given for its family');
  assert.equal(handlePoseKey('Handle_Deco'), 'deco'); assert.equal(handlePoseKey('Handle_BlockBar_B'), 'blockbar_b'); assert.equal(handlePoseKey('Handle_Crystal_A'), 'crystal_a');
  assert.equal(handlePoseKey('Faceplate_Essential_1W-1H'), null);
  assert.equal(handlePoseKey(undefined), null);
  /* the material's axis and the geometry's stamp must be asked the same question, or a Deco handle's
     layer lines and its plate face disagree about which way it printed */
  const fnBody = (name) => {
    const at = main.indexOf(`function ${name}(`);
    assert.ok(at >= 0, `main.js has no function ${name}`);
    return main.slice(at, main.indexOf('\n}', at));
  };
  assert.match(fnBody('buildAxisForKey'), /buildAxisForType\([^;]*handlePoseNow\(\)/);
  assert.match(fnBody('stampBedFaces'), /buildAxisForType\([^;]*handlePoseKey\(node\)/);
});

/* ── 8. the cabinet doors' own pose ─────────────────────────────────────────────────────── */

/* Joey 2026-11-20: "The essential and Chevron doors will print face down only". A door is billed as a 'Faceplate' row,
   and until 2026-11-21 it drew the faceplate material, whose axis is the faceplate FAMILY's: under Classic, Classic Pro
   and EdgeLabel (back-down, +Z) the door's back wore the finish and its face was plain (Joey 2026-11-21: "we don't seem
   to have a build plate texture on the essential door face yet?"). It now draws a material of its own, 'Door'
   (generate.js materialTypeOf), whose axis is the door's. */
const FAMILIES = ['essential', 'chevron', 'classic', 'classicpro', 'edgelabel'];

test('a cabinet door prints face-down: axis -Z for both door styles, whatever the faceplate family', () => {
  for (const door of ['essential', 'chevron']) {
    for (const fam of [...FAMILIES, null]) assert.deepEqual(buildAxisForType('Door', fam, null, door), [0, 0, -1], `${door} door under ${fam}`);
  }
  /* keyed by door style: a style with no confirmed pose stays plain */
  for (const door of ['classic', 'edgelabel', null, undefined]) assert.equal(buildAxisForType('Door', 'essential', null, door), null, `a ${door} door has no confirmed pose`);
  /* and the faceplates keep their family's axis - which is why a door cannot share their material */
  assert.deepEqual(buildAxisForType('Faceplate', 'edgelabel'), [0, 0, 1]);
  assert.deepEqual(buildAxisForType('Faceplate', 'essential'), [0, 0, -1]);
});

test('doorPoseKey reads the style off every door node the pools ship, and off nothing else', () => {
  assert.equal(doorPoseKey('Door_Essential_2W-2H'), 'essential');
  assert.equal(doorPoseKey('Door_Chevron_1W-3H_RH'), 'chevron');
  for (const n of ['Faceplate_Essential_1W-1H', 'Handle_Deco', 'Knob_Deco', 'CabinetHinge_Body_L', 'CabinetLatch_Door_R', 'Door_Essential', '', null, undefined]) {
    assert.equal(doorPoseKey(n), null, `${n} is not a door`);
  }
  const names = new Set();
  for (const coll of readdirSync(join(root, 'parts'))) {
    if (!/^\d+$/.test(coll)) continue;
    for (const f of readdirSync(join(root, 'parts', coll))) if (/^Door_.*\.lib\.glb$/.test(f)) names.add(f.slice(0, -'.lib.glb'.length));
  }
  assert.ok(names.size >= 96, `only ${names.size} door nodes in the pools - the sweep is broken`);
  for (const n of names) assert.ok(['essential', 'chevron'].includes(doorPoseKey(n)), `${n} reads as ${doorPoseKey(n)}`);
});

test('a door row stays a Faceplate row with no colour of its own; only its MATERIAL is the door\'s, and it maps back to the faceplate palette', () => {
  const base = { mount: 'tabletop', length: 240, handleStyle: 'deco', wallStagger: false, backCover: false, feet: 'tpu',
    removedStoppers: [], gridW: 3, gridH: 4, nextId: 9 };
  for (const doorStyle of ['essential', 'chevron']) {
    for (const faceStyle of FAMILIES) {
      const gen = generateManifest({ ...base, faceStyle, doorStyle, placed: [
        { id: 'u1', x: 0, y: 0, w: 2, hh: 8, fill: 'cabinet' }, { id: 'u2', x: 2, y: 0, w: 1, hh: 8, fill: 'cabinet', hinge: 'right' }] });
      assert.ok(gen.manifest, (gen.errors || []).join('; '));
      const doors = gen.manifest.parts.filter((p) => doorPoseKey(p.node));
      assert.equal(doors.length, 2, `${doorStyle} doors under ${faceStyle}: ${doors.map((p) => p.node)}`);
      for (const p of doors) {
        assert.equal(p.type, 'Faceplate', 'the door is listed, billed and coloured as a faceplate');
        assert.equal(doorPoseKey(p.node), doorStyle);
        assert.equal(materialTypeOf(p.type, p.node), 'Door');
        assert.deepEqual(buildAxisForType(materialTypeOf(p.type, p.node), faceStyle, null, doorPoseKey(p.node)), [0, 0, -1],
          `the ${p.node} material grows face first under ${faceStyle} faceplates`);
      }
      // (a hinge or latch piece draws a material named for its node: section 8c)
      for (const p of gen.manifest.parts) if (!doorPoseKey(p.node) && !/^Cabinet(Hinge|Latch)_/.test(p.node)) assert.equal(materialTypeOf(p.type, p.node), p.type, `${p.node} draws its own type`);
      assert.equal('Door' in gen.manifest.colors, false, 'the palette has no door key: the door follows the faceplate');
    }
  }
  for (const z of ['', ':FACE', ':GRIP']) {
    assert.equal(paletteKeyOf('Door' + z), 'Faceplate' + z);
    assert.equal(paletteKeyOf('Faceplate' + z), 'Faceplate' + z);
  }
  for (const k of ['Case', 'Handle', 'QuickLock', 'Label:STRIPE@sky-blue', 'Doorstop']) assert.equal(paletteKeyOf(k), k);
  assert.equal(materialTypeOf('QuickLock', 'Door_Essential_1W-1H'), 'QuickLock', 'only a Faceplate row becomes a door material');
});

/* ── 8b. the cabinet knobs' own material (2026-11-25) ───────────────────────────────────── */

/* A 1H door's knob is billed as a 'Handle' row, and drew the shared 'Handle' material, whose axis main.js's handlePoseNow
   read off the FIRST Handle row. The knob row comes first, so in any build with a 1H cabinet the Deco handles lost their
   confirmed finish (seen on screen 2026-11-25, High: the handle material carried no axis beside a 1H cabinet, [0, -1, 0]
   without one). The knob now draws 'Knob', and handlePoseNow reads past it. It drew plain until Joey confirmed the knobs'
   pose (2026-11-27): both lie on their side as their release STLs lie, growing along -X (generate.js PLATE_POSE 'knob'). */
test("a cabinet knob draws its own material, posed as the knobs print, coloured as a handle, and no longer decides the handles' pose", async () => {
  for (const node of ['Knob_Deco', 'Knob_BlockBar']) {
    assert.equal(materialTypeOf('Handle', node), 'Knob', `${node} draws the knob material`);
    assert.equal(materialTypeOf('Faceplate', node), 'Faceplate', 'only a Handle row becomes a knob material');
  }
  for (const node of ['Handle_Deco', 'Handle_BlockBar_B', 'Handle_Crystal_A']) assert.equal(materialTypeOf('Handle', node), 'Handle', `${node} stays a handle`);
  /* the knobs' own pose, whatever the build's handle style: the handles' cannot reach it */
  for (const h of ['deco', 'blockbar_b', null]) assert.deepEqual(buildAxisForType('Knob', 'essential', h), [-1, 0, 0], `a knob under ${h} handles`);
  assert.deepEqual(buildAxisForType('Handle', 'essential', 'deco'), [0, -1, 0], 'and the Deco handle keeps its own');
  /* the material is shared, so the pose reaches every knob the generator places: these two are the ones Joey confirmed. A new
     knob joins this list only with its own words (and its GLB check below). */
  const knobs = new Set();
  for (const coll of readdirSync(join(root, 'parts'))) {
    if (!/^\d+$/.test(coll)) continue;
    for (const f of readdirSync(join(root, 'parts', coll))) {
      const n = f.endsWith('.lib.glb') ? f.slice(0, -'.lib.glb'.length) : null;
      if (n && materialTypeOf('Handle', n) === 'Knob') knobs.add(n);
    }
  }
  assert.deepEqual([...knobs].sort(), ['Knob_BlockBar', 'Knob_Deco'], 'the knobs that draw the knob material');
  /* against each GLB: lying on its side means a full flat side face on the bed plane along the axis. MEASURED 2026-11-27:
     360 mm2 on the Deco knob, 198 on the BlockBar, and the same on the top - either side down is a flat side (the release
     file's is taken) */
  for (const [node, flat] of [['Knob_Deco', 360], ['Knob_BlockBar', 198]]) {
    const axis = [-1, 0, 0], g = await readGlbTriangles(join(root, 'parts', '185', node + '.lib.glb'));
    const P = g.positions, I = g.indices, h = (v) => P[3 * v] * axis[0] + P[3 * v + 1] * axis[1] + P[3 * v + 2] * axis[2];
    let lo = Infinity;
    for (let v = 0; v < P.length / 3; v++) lo = Math.min(lo, h(v));
    let down = 0;
    for (let t = 0; t < I.length / 3; t++) {
      const [a, b, c] = [I[3 * t], I[3 * t + 1], I[3 * t + 2]].map((v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const area = Math.hypot(...n) / 2, along = (n[0] * axis[0] + n[1] * axis[1] + n[2] * axis[2]) / (2 * area || 1);
      if (along < -0.99 && Math.max(...[I[3 * t], I[3 * t + 1], I[3 * t + 2]].map(h)) < lo + 0.05) down += area;
    }
    assert.ok(Math.abs(down - flat) < 1, `${node}: ${down.toFixed(1)} mm2 flat on its bed plane`);
  }
  for (const z of ['', ':FACE']) assert.equal(paletteKeyOf('Knob' + z), 'Handle' + z);
  assert.equal(paletteKeyOf('Knobbly'), 'Knobbly', 'only the knob key and its zones map');
  /* the premise of the fault, pinned: a build with a 1H cabinet and Deco-handle drawers lists the knob row first, whichever
     unit is placed first, so a read of "the first Handle row" finds the knob */
  const base = { mount: 'tabletop', length: 185, faceStyle: 'essential', doorStyle: 'essential', handleStyle: 'deco', feet: 'tpu',
    removedStoppers: [], gridW: 3, gridH: 1, nextId: 3 };
  const decor = { id: 'u1', x: 0, y: 0, w: 2, hh: 2, fill: 'decor' }, cab = { id: 'u2', x: 2, y: 0, w: 1, hh: 2, fill: 'cabinet' };
  for (const placed of [[decor, cab], [{ ...cab, x: 0 }, { ...decor, x: 1 }]]) {
    const gen = generateManifest({ ...base, placed });
    assert.ok(gen.manifest, (gen.errors || []).join('; '));
    const rows = gen.manifest.parts.filter((p) => p.type === 'Handle').map((p) => p.node);
    assert.deepEqual(rows, ['Knob_Deco', 'Handle_Deco'], `the Handle rows, in order (${placed.map((u) => u.fill)})`);
    assert.equal(rows.find((n) => materialTypeOf('Handle', n) === 'Handle'), 'Handle_Deco', 'reading past the knob finds the handle');
    assert.equal('Knob' in gen.manifest.colors, false, 'the palette has no knob key: the knob follows the handle');
  }
  /* main.js: the build's handle style is read from a handle row, never a knob's, and the knob material is dropped with the handles' */
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  assert.match(main, /const handlePoseNow = \(\) => handlePoseKey\(manifest\?\.parts\?\.find\(\(p\) => p\.type === 'Handle' && materialTypeOf\(p\.type, p\.node\) === 'Handle'\)/);
  assert.match(main, /if \(drop\.has\('Handle'\)\) drop\.add\('Knob'\);/);
});

/* ── 8c. the cabinet hinge and latch pieces' own materials (2026-11-27) ───────────────────── */

/* Each piece prints in its own pose (generate.js HARDWARE_PLATE_JOBS, the release STLs' layout), and the poses do not share
   an axis - the body and the side clip grow off their mounting plate, -X for the left hand and +X for the right, the claws
   and the door clip along +Z - so each piece draws a material named for its node, coloured as its row. */
const PIECE_AXES = {
  CabinetHinge_Body_L: [-1, 0, 0], CabinetHinge_Body_R: [1, 0, 0], CabinetHinge_Claws_L: [0, 0, 1], CabinetHinge_Claws_R: [0, 0, 1],
  CabinetLatch_Side_L: [-1, 0, 0], CabinetLatch_Side_R: [1, 0, 0], CabinetLatch_Door_L: [0, 0, 1], CabinetLatch_Door_R: [0, 0, 1],
};
test('each cabinet hinge and latch piece draws a material of its own, posed as its print job, coloured as its row', async () => {
  for (const [node, axis] of Object.entries(PIECE_AXES)) {
    const row = node.split('_')[0];
    assert.equal(materialTypeOf(row, node), node, `${node} draws its own material`);
    assert.equal(materialTypeOf('QuickLock', node), 'QuickLock', 'only its own row type becomes a piece material');
    assert.deepEqual(buildAxisForType(node, 'essential', 'deco', 'essential'), axis, `${node} grows along ${axis}`);
    for (const z of ['', ':FACE']) assert.equal(paletteKeyOf(node + z), row + z, `${node}${z} is coloured as ${row}${z}`);
    /* the axis against the piece's own geometry: it grows off its bed face, so the lowest plane along the axis carries
       the most flat area facing down it - more than the highest plane carries facing up it */
    const g = await readGlbTriangles(join(root, 'parts', '185', node + '.lib.glb'));
    const P = g.positions, I = g.indices, h = (v) => P[3 * v] * axis[0] + P[3 * v + 1] * axis[1] + P[3 * v + 2] * axis[2];
    let lo = Infinity, hi = -Infinity;
    for (let v = 0; v < P.length / 3; v++) { lo = Math.min(lo, h(v)); hi = Math.max(hi, h(v)); }
    let down = 0, up = 0;
    for (let t = 0; t < I.length / 3; t++) {
      const [a, b, c] = [I[3 * t], I[3 * t + 1], I[3 * t + 2]].map((v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const area = Math.hypot(...n) / 2, along = (n[0] * axis[0] + n[1] * axis[1] + n[2] * axis[2]) / (2 * area || 1);
      const ht = Math.max(...[I[3 * t], I[3 * t + 1], I[3 * t + 2]].map(h)), hb = Math.min(...[I[3 * t], I[3 * t + 1], I[3 * t + 2]].map(h));
      if (along < -0.99 && ht < lo + 0.05) down += area;
      if (along > 0.99 && hb > hi - 0.05) up += area;
    }
    assert.ok(down > up && down > 20, `${node}: ${down.toFixed(1)} mm2 flat on its bed plane against ${up.toFixed(1)} on its top`);
  }
  assert.equal(paletteKeyOf('CabinetHinge'), 'CabinetHinge', 'the row keys map to themselves');
  assert.equal(paletteKeyOf('CabinetHinge_Pin_L'), 'CabinetHinge_Pin_L', 'only a piece the print jobs name maps');
  assert.equal(materialTypeOf('CabinetHinge', 'CabinetHinge_Pin_L'), 'CabinetHinge');
  /* a build with both hands: every hinge and latch instance draws a piece material, and the palette has no piece keys */
  const gen = generateManifest({ mount: 'tabletop', length: 185, faceStyle: 'essential', doorStyle: 'essential', handleStyle: 'deco',
    feet: 'tpu', removedStoppers: [], gridW: 2, gridH: 1, nextId: 3,
    placed: [{ id: 'u1', x: 0, y: 0, w: 1, hh: 2, fill: 'cabinet' }, { id: 'u2', x: 1, y: 0, w: 1, hh: 2, fill: 'cabinet', hinge: 'right' }] });
  assert.ok(gen.manifest, (gen.errors || []).join('; '));
  const typeOf = (i) => gen.manifest.parts.find((p) => p.node === i.node)?.type || i.type;
  const pieces = gen.manifest.instances.filter((i) => ['CabinetHinge', 'CabinetLatch'].includes(typeOf(i)));
  assert.deepEqual([...new Set(pieces.map((i) => i.node))].sort(), Object.keys(PIECE_AXES).sort(), 'both hands place all eight pieces');
  for (const i of pieces) assert.equal(materialTypeOf(typeOf(i), i.node), i.node);
  for (const n of Object.keys(PIECE_AXES)) assert.equal(n in gen.manifest.colors, false, `the palette has no ${n} key`);
});

/* The real triangles, through bed-finish.js's own rule: a face takes the finish when its geometric normal points down the
   build axis and it lies within CONTACT_BAND_MM of the part's lowest plane along it. Areas in mm², by zone. */
async function doorContact(node, axis) {
  const g = await readGlbTriangles(join(root, 'parts', '185', node + '.lib.glb'));
  const { mm } = BF.bedFaceAttributes([Float32Array.from(g.positions)], axis);
  const P = mm[0], I = g.indices;
  const h = (v) => P[3 * v] * axis[0] + P[3 * v + 1] * axis[1] + P[3 * v + 2] * axis[2];   // height above the bed plane
  const out = { contact: {}, band: {}, plain: [], xy: 0 };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let v = 0; v < P.length / 3; v++) { x0 = Math.min(x0, P[3 * v]); x1 = Math.max(x1, P[3 * v]); y0 = Math.min(y0, P[3 * v + 1]); y1 = Math.max(y1, P[3 * v + 1]); }
  out.xy = (x1 - x0) * (y1 - y0);
  for (let t = 0; t < I.length / 3; t++) {
    const [a, b, c] = [I[3 * t], I[3 * t + 1], I[3 * t + 2]];
    const u = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), w = [0, 1, 2].map((k) => P[3 * c + k] - P[3 * a + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], len = Math.hypot(...n);
    if (!len || (n[0] * axis[0] + n[1] * axis[1] + n[2] * axis[2]) / len > -0.999) continue;   // not facing down the axis
    const hs = [h(a), h(b), h(c)], zone = g.zones[t];
    if (Math.max(...hs) <= BF.CONTACT_BAND_MM[0]) out.contact[zone] = (out.contact[zone] || 0) + len / 2;
    else if (Math.min(...hs) < BF.CONTACT_BAND_MM[1]) out.band[zone] = (out.band[zone] || 0) + len / 2;
    else out.plain.push({ zone, h: Math.min(...hs), area: len / 2 });
  }
  return out;
}

test('on the real door GLBs the face is what touches the plate, and the Chevron door\'s recessed backer stays plain', async () => {
  for (const node of ['Door_Essential_2W-2H', 'Door_Essential_1W-1H_RH', 'Door_Chevron_2W-2H', 'Door_Chevron_1W-1H_RH']) {
    const axis = buildAxisForType('Door', 'edgelabel', null, doorPoseKey(node));
    const c = await doorContact(node, axis);
    assert.deepEqual(Object.keys(c.contact), ['FACE'], `${node}: only the FACE zone lies on the plate (${JSON.stringify(c.contact)})`);
    assert.deepEqual(c.band, {}, `${node}: nothing sits half in the contact band`);
    /* MEASURED 2026-11-21: 99 % of an Essential door's outline is face on the plate, 91 % of a Chevron door's (its strip
       tops; the rest is the gaps between them) */
    assert.ok(c.contact.FACE > 0.85 * c.xy, `${node}: ${c.contact.FACE.toFixed(0)} mm² of face on the plate, of a ${c.xy.toFixed(0)} mm² outline`);
    if (/Chevron/.test(node)) {
      const backer = c.plain.filter((f) => f.zone === 'BODY' && Math.abs(f.h - 2) < 0.05).reduce((s, f) => s + f.area, 0);
      assert.ok(backer > 50, `${node}: the backer between the strips is 2 mm up and plain (${backer.toFixed(0)} mm²)`);
    }
    /* the axis the door wore before, under EdgeLabel faceplates: its BACK on the plate, its face plain. So this test tells
       the two apart. */
    const was = await doorContact(node, buildAxisForType('Faceplate', 'edgelabel'));
    assert.equal(was.contact.FACE, undefined, `${node}: on the faceplate's back-down axis the face is not on the plate`);
    assert.ok(was.contact.BODY > 0, `${node}: on the faceplate's back-down axis the back is`);
  }
});

test('main.js gives the door its own material at every place a part takes one, and asks the colour of the faceplate key', () => {
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  const fnBody = (name) => {
    const at = main.search(new RegExp(`(function ${name}\\(|const ${name} = )`));
    assert.ok(at >= 0, `main.js has no ${name}`);
    return main.slice(at, main.indexOf('\n}', at));
  };
  /* the geometry is stamped, and the material built, from ONE answer: the material type */
  assert.match(fnBody('adoptTemplate'), /const mt = materialTypeOf\(type, node\)/);
  assert.match(fnBody('adoptTemplate'), /baseMatFor\(mt, zone\)/);
  assert.match(fnBody('adoptTemplate'), /stampBedFaces\(sceneRoot, mt, node\)/);
  assert.match(fnBody('stampBedFaces'), /buildAxisForType\([^;]*doorPoseKey\(node\) \|\| doorPoseNow\(\)/);
  assert.match(fnBody('buildAxisForKey'), /buildAxisForType\([^;]*doorPoseNow\(\)\)/);
  /* materialFor: the palette's key for locks and a unit's colours, the material's key for every registry. Since 2026-11-23
     materialFor wraps materialForBase (the Chevron strip mix clones what the base returns), and the base holds these reads */
  assert.match(fnBody('materialFor'), /const m = materialForBase\(inst, highlighted, zone\)/);
  const mf = fnBody('materialForBase');
  assert.match(mf, /const mt = materialTypeOf\(type, inst\.cfg\.node\), mkey = zoneKey\(mt, zone\)/);
  assert.match(mf, /overrideFor\(unitOf\(inst\), key\)/);
  assert.match(mf, /overrideMatFor\(mkey,/);
  assert.match(mf, /baseMatFor\(mt, zone\)/);
  assert.doesNotMatch(mf, /cache\[key\]/, 'a highlight cached by the palette key would hand a door a faceplate clone');
  /* the colour and finish reads of a material key go through the palette's key */
  /* since 2026-12-08 the filament read is activeFilament (the entry: a filament of the visitor's own carries its finish), and
     activeLabel is its name */
  for (const name of ['activeHex', 'activeFilament']) assert.match(fnBody(name), /key = paletteKeyOf\(key\)/, name);
  assert.match(main, /const activeLabel = key => \{ const f = activeFilament\(key\); return \(f && f\.name\) \|\| null; \};/);
  assert.match(main, /const colorLocked = type => \{\n[^\n]*paletteKeyOf\(type\)/);
  assert.match(main, /const ownPlateOf = \(type\) => \{ type = paletteKeyOf\(type\);/);
  /* the debug check compares the stamp with the material it draws */
  assert.match(main, /want = buildAxisForKey\(zoneKey\(materialTypeOf\(type, inst\.cfg\.node\)/);
  /* every other place that hands a part a material from its type: the product preview and the look cards */
  assert.match(main, /const t = typeByNode\[node\], mt = materialTypeOf\(t, node\)/);
  assert.match(main, /lookItems\.push\(\{ mesh: o, type: t, mt,/);
});

test('the holographic pattern at one physical size (the ?holotile trial): the same millimetres on a long part and a small one, and unchanged without it', () => {
  const plate = (w, h) => [Float32Array.from([0, 0, 0, w, 0, 0, w, h, 0, 0, h, 0])];   // a rectangle in the bed plane, the build axis z
  const axis = [0, 0, 1];
  // as it was: each part's longer side is one pattern, so 10 mm is a different share of the pattern on each part
  const long = BF.bedFaceAttributes(plate(175, 55), axis).uv[0], small = BF.bedFaceAttributes(plate(87, 27), axis).uv[0];
  assert.ok(Math.abs(long[2] - 1) < 1e-6 && Math.abs(small[2] - 1) < 1e-6, 'without a tile each part spans the whole pattern');
  assert.ok(Math.abs(long[5] - 55 / 175) < 1e-6, 'one scale on both axes');
  // with a tile: u and v are millimetres over the tile on every part, whatever its size or shape
  for (const [w, h] of [[175, 55], [87, 27], [351, 167]]) {
    const uv = BF.bedFaceAttributes(plate(w, h), axis, 180).uv[0];
    assert.ok(Math.abs(uv[2] - w / 180) < 1e-6 && Math.abs(uv[5] - h / 180) < 1e-6, `${w} x ${h}: ${[uv[2], uv[5]]}`);
  }
  // and main.js passes its switch to both callers and to the face-down plates' own UVs
  const main = readFileSync(join(root, 'js', 'main.js'), 'utf8');
  assert.equal((main.match(/bedFaceAttributes\([^;]*, HOLO_TILE_MM\)/g) || []).length, 2);
  assert.match(main, /const HOLO_TILE_MM = \(\(\) => \{ const v = \+new URLSearchParams\(location\.search\)\.get\('holotile'\); return v >= 20 && v <= 1000 \? v : 0; \}\)\(\);/);
  assert.match(main, /sx = HOLO_TILE_MM \? HOLO_TILE_MM \/ \(ws\.x \|\| 1\) : bb\.max\.x - bb\.min\.x \|\| 1/);
  assert.match(main, /const ox = HOLO_TILE_MM \? 0 : bb\.min\.x, oy = HOLO_TILE_MM \? 0 : bb\.min\.y;/, 'the trial measures from the model\u2019s origin, the same for a plate\u2019s body and face');
});
