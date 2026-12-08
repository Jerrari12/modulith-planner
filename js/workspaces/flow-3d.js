/* THE FILAMENT FLOW IN 3D (Joey, 2026-12-07: of the isometric sketch beside the flat views, "i think this view is more
 * effective than the horizontal view ... Should we try prototyping the 3d view?"; then, of the first try, "those are way
 * too small ... it can totally use the same colors and appearance and 3d rendering style as the rest of the items in the
 * planner").
 *
 * The floor is js/workspaces/flow-layout.js layoutFloor, in real millimetres: each distinct part stands as its own model,
 * cloned from the build on the stage (the planner's materials and colours), turned so its long side runs along the flow;
 * the spools are the planner's spool model (js/scenes/spool.js) at true size, one per kg needed, four high, the recommended
 * extra a ghost; every band is a flat ribbon on the floor as wide as its grams. Lit by a small studio like the stage's.
 * The labels are HTML pills in the dimension labels' style over the scene, placed together each draw: a part's xN on the
 * floor beside it, sliding further out with a short leader only when it must.
 *
 * A fixed isometric camera (Joey: "isometric with limited rotation, if any rotation at all?"): drag to pan, wheel to zoom,
 * Reset view to frame it all. It draws only when something changes.
 */
import * as THREE from 'three';
import { loadSpool, makeSpool, disposeSpool, SPOOL } from '../scenes/spool.js';
import { layoutFloor, FLOOR, chipNames } from './flow-layout.js';

const SPOOL_K = FLOOR.SPOOL_D / 200;   // the spool model is 200 mm across
const STACK = SPOOL.half * 2 * SPOOL_K + 12;   // mm between stacked spools: the drum's width and its flanges
const LIFT = 0.8;                       // mm, a band above the floor (each a little more, so none fight)
const ISO = new THREE.Vector3(1, 1.08, 1).normalize();   // spools upper left, the parts in a line running down to the left
/* SMALL PARTS (Joey: "should we scale small parts ... or keep them all true to size?"; Astra 01a252b5): a part whose longest
   side is under MIN_SHOW mm is drawn enlarged to it, and says so ("display 2.4x" in its pill, the factor and its real size in
   its card). The mesh only: its band and grams are never scaled. Provisional, to be tuned at overview zoom. */
export const MIN_SHOW = 60;
/* a colour's relative luminance, for the parts that would vanish against the pane (black on the dark theme) */
const lum = (c) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };

function findModel(scene, node) {
  let hit = null;
  scene.traverse((o) => { if (!hit && o.name === node && (o.isMesh || (o.isGroup && o.children.some((c) => c.isMesh)))) hit = o; });
  return hit;
}
/* a copy of the stage's part, its world rotation and scale kept and its translation dropped (the stage's groups scale their
   parts: dropping it drew 2 mm cases). Geometry and materials are shared with the stage, so its colours are the build's */
function cloneModel(src) {
  src.updateWorldMatrix(true, true);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  src.matrixWorld.decompose(p, q, s);
  const c = src.clone(true);
  c.matrixAutoUpdate = true;
  c.position.set(0, 0, 0); c.quaternion.copy(q); c.scale.copy(s);
  c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.visible = true; } });
  const wrap = new THREE.Group();
  wrap.add(c);
  return wrap;
}
function stripeTexture(hexes) {
  const n = hexes.length, cv = document.createElement('canvas');
  cv.width = 8 * n; cv.height = 8;
  const g = cv.getContext('2d');
  hexes.forEach((h, k) => { g.fillStyle = h; g.fillRect(k * 8, 0, 8, 8); });
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.rotation = Math.PI / 4;
  t.repeat.set(1 / (14 * n), 1 / (14 * n));   // a stripe every 14 mm
  return t;
}
/* a ribbon (floor mm, x and z) as a mesh */
function floorMesh(pts, material, lift) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), 1);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, material); m.position.y = lift; m.receiveShadow = true;
  return m;
}
/* a floored line, dashed: every other stretch of a thin band along the same curve */
function dashedMesh(a, b, w, material, lift) {
  const n = 40, dx = b[0] - a[0], pos = [];
  const at = (t) => { const s = 1 - t; return [s * s * s * a[0] + 3 * s * s * t * (a[0] + dx / 2) + 3 * s * t * t * (b[0] - dx / 2) + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * a[1] + 3 * s * t * t * b[1] + t * t * t * b[1]]; };
  for (let i = 0; i < n; i += 2) {
    const p0 = at(i / n), p1 = at((i + 1) / n);
    const q = [[p0[0], p0[1] - w / 2], [p1[0], p1[1] - w / 2], [p1[0], p1[1] + w / 2], [p0[0], p0[1] + w / 2]].map((p) => [p[0], lift, p[1]]);
    pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}
/* the studio the parts reflect: a dim room with soft panels, as the stage's own (main.js studioRoom), so physical materials
   read the same here */
function studio(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x9aa0aa, side: THREE.BackSide })));
  const panel = (k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(5, 9, 9, -7, 7, 5); panel(1.4, 9, 9, 8, 3, 2); panel(2.2, 12, 3, 0, 5, -10); panel(0.8, 16, 16, 0, -9, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  room.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return tex;
}

/* the 3D view in `host`. opts: { stage, spoolUrl, onPick(partIndex, rect), onEmpty() }. draw(input): { flow, nodeOf(part),
   labelOf(fl), D(hex), dark, gramsText } */
export function createFlow3D(host, { stage, spoolUrl = SPOOL.glb, onPick = null, onEmpty = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const canvas = renderer.domElement;
  canvas.className = 'pf3-canvas';
  const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leaders.setAttribute('class', 'pf3-leaders');
  const overlay = document.createElement('div');
  overlay.className = 'pf3-labels';
  host.append(canvas, leaders, overlay);

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100000, 100000);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.1);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 1.2;
  scene.add(hemi, sun, sun.target);
  const world = new THREE.Group();
  scene.add(world);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  const view = { target: new THREE.Vector3(), zoom: 1, box: new THREE.Box3(), frameH: 1 };
  let input = null, plan = null, parts = [], owned = [], spoolGroups = [], spoolGeo = null;
  if (new URLSearchParams(location.search).has('debug')) window.__GEN2_FLOW3D__ = { scene, world, camera, view, get parts() { return parts; }, get plan() { return plan; } };   // ?debug=1, as the stage's hook

  function clear() {
    for (const o of owned) { if (o.isBufferGeometry) o.dispose(); else if (o.isMaterial) { if (o.map) o.map.dispose(); o.dispose(); } }
    for (const g of spoolGroups) disposeSpool(g);
    // the see-through copies go with the scene they dimmed (Terra 01a2530c: kept across rebuilds, a stage material swap grew them)
    for (const d of dimCache.values()) d.dispose(); dimCache.clear();
    owned = []; parts = []; spoolGroups = [];
    world.clear();
  }
  function material(hex, opts = {}) {
    // double-sided: a ribbon laid on the floor faces down after its turn
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.7, metalness: 0, side: THREE.DoubleSide, ...opts });
    owned.push(m);
    return m;
  }

  /* A PART LOST AGAINST THE PANE (Joey: "what if the user has a filament color very close to the color of the background such
     as these black parts on this dark grey background"): the build's colours stay true; instead the scene stands on a mat a
     few shades off the pane, a rim light from behind picks out silhouettes, and a part whose colour is within reach of the
     pane's own takes a faint outline of its creases (one EdgesGeometry per shared geometry, cached) */
  const edgeCache = new Map();
  function outlineIfLost(obj, dark) {
    obj.traverse((m) => {
      if (!m.isMesh || !m.material || Array.isArray(m.material) || !m.material.color) return;
      const L = lum(m.material.color);
      if (dark ? L > 0.06 : L < 0.7) return;
      let eg = edgeCache.get(m.geometry.uuid);
      if (!eg) { eg = new THREE.EdgesGeometry(m.geometry, 38); edgeCache.set(m.geometry.uuid, eg); }
      const line = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: dark ? 0xa1a1aa : 0x55565c, transparent: true, opacity: dark ? 0.5 : 0.45 }));
      line.raycast = () => {}; owned.push(line.material);
      m.add(line);
    });
  }
  /* what the card says about a part drawn larger than life (SMALL PARTS) */
  function displayInfo(p) {
    if (!p || !(p.display > 1.01) || !p.real) return null;
    return { factor: p.display, dims: [p.real.x, p.real.z, p.real.y].map((v) => Math.round(v)) };
  }
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2c2d31, roughness: 0.95 }));
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.2; mat.receiveShadow = true;
  scene.add(mat);
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(rim, rim.target);

  async function build() {
    const mine = input;   // a draw that starts while this one waits for the spool model wins; this one then stops
    try { spoolGeo = spoolGeo || await loadSpool(spoolUrl); } catch { spoolGeo = null; }
    if (input !== mine) return;
    clear();
    const { flow, nodeOf, D } = mine;
    const filament = new Map(flow.filaments.map((x) => [x.id, x]));
    // the parts first: their footprints set the floor plan. Each turned so its long side runs along the flow
    const models = flow.parts.map((p) => { const node = nodeOf(p); const src = node && findModel(stage.scene, node); return src ? cloneModel(src) : null; });
    const sizes = models.map((m) => {
      if (!m) return { w: 70, d: 70 };
      let b = new THREE.Box3().setFromObject(m);
      if (b.max.z - b.min.z > b.max.x - b.min.x) { m.rotation.y = Math.PI / 2; m.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(m); }
      const real = b.getSize(new THREE.Vector3()), longest = Math.max(real.x, real.y, real.z);
      m.userData.real = real.clone(); m.userData.display = 1;
      if (longest > 0 && longest < MIN_SHOW) {   // a small part, enlarged and marked (SMALL PARTS)
        m.userData.display = MIN_SHOW / longest;
        m.scale.multiplyScalar(m.userData.display); m.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(m);
      }
      m.userData.box = b;
      return { w: b.max.x - b.min.x, d: b.max.z - b.min.z };
    });
    plan = layoutFloor(flow, sizes);
    for (const pl of plan.parts) {
      let m = models[pl.part];
      if (m) {
        const b = m.userData.box;
        m.position.set(pl.x - b.min.x, -b.min.y, pl.cz - (b.min.z + b.max.z) / 2);
      } else {   // no model on the stage: a plain block in its filament, so the part still has a place and a label
        const fl = filament.get(flow.parts[pl.part].ids[0]);
        m = new THREE.Mesh(new THREE.BoxGeometry(70, 24, 70), material(fl ? D(fl.hex) : '#999999'));
        owned.push(m.geometry);
        m.position.set(pl.x + 35, 12, pl.cz);
      }
      m.traverse((c) => { c.userData.partOf = pl.part; });
      world.add(m);
      const box = new THREE.Box3().setFromObject(m);
      parts.push({ obj: m, part: pl.part, box, cz: pl.cz, display: m.userData.display || 1, real: m.userData.real || null });
      if (mine.dark != null) outlineIfLost(m, mine.dark);
    }
    // the bands and hairlines on the floor
    let lift = LIFT;
    for (const h of plan.hairs) { const m = floorMesh(h.pts, material(D(h.hex)), lift); m.userData.hair = h; owned.push(m.geometry); world.add(m); lift += 0.06; }
    for (const b of plan.bands) {
      const g = flow.groups[b.group];
      const bandMat = b.hex ? material(D(b.hex)) : g.multi && !b.floored ? material('#ffffff', { map: stripeTexture(g.ids.map((id) => D(filament.get(id).hex))) }) : material(mine.dark ? '#a1a1aa' : '#66676d');
      const m = b.floored ? dashedMesh(b.ab[0], b.ab[1], b.w, bandMat, lift) : floorMesh(b.pts, bandMat, lift);
      m.userData.band = b;
      if (b.share) {   // the part's strand along the trunk, shown only while that part is picked (THE SPOTLIGHT)
        const sm = b.share.pts ? floorMesh(b.share.pts, material(b.hex ? D(b.hex) : (mine.dark ? '#d4d4d8' : '#4a4b50')), lift + 0.4) : dashedMesh(b.share.ab[0], b.share.ab[1], b.share.w, material(b.hex ? D(b.hex) : '#a1a1aa'), lift + 0.4);
        sm.visible = false; sm.userData.shareOf = b.part; owned.push(sm.geometry); world.add(sm);
      }
      if (b.floored && b.ext != null) { const x = dashedMesh(b.ab[1], [b.ext, b.ab[1][1]], b.w, bandMat, lift); x.userData.band = b; owned.push(x.geometry); world.add(x); }   // its straight run to the second lane
      owned.push(m.geometry); world.add(m); lift += 0.06;
    }
    // the spools: true size, towers of four, the recommended extra a ghost
    for (const t of plan.towers) {
      const fl = filament.get(t.id);
      for (const st of t.stacks) for (let lv = 0; lv < st.n; lv++) {
        const i = st.first + lv, ghost = i >= t.spools;
        let o;
        if (spoolGeo) {
          o = makeSpool(spoolGeo, D(fl.hex)); o.scale.setScalar(SPOOL_K); spoolGroups.push(o);
          if (ghost) o.traverse((c) => { if (c.isMesh && c.material && c.material.colorWrite !== false) { c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = 0.25; c.material.depthWrite = false; c.castShadow = false; owned.push(c.material); } });
        } else {
          o = new THREE.Mesh(new THREE.CylinderGeometry(100, 100, 60, 48), material(D(fl.hex), ghost ? { transparent: true, opacity: 0.25 } : {}));
          owned.push(o.geometry);
        }
        o.position.set(st.x, STACK * (lv + 0.5), st.z);
        o.userData.spoolOf = t.id;
        world.add(o);
      }
    }
    // a text summary for screen readers: the canvas itself says nothing (design review #5)
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `3D filament flow: ${flow.filaments.length} filament${flow.filaments.length === 1 ? '' : 's'} on ${flow.spools} spool${flow.spools === 1 ? '' : 's'}, ${Math.round(flow.grams)} g, to ${flow.parts.length} parts (${flow.pieces} pieces). Each part's pill opens its details.`);
    view.box.setFromObject(world);
    const c = view.box.getCenter(new THREE.Vector3()), sz = view.box.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.z);
    floor.scale.set(r * 3, r * 3, 1); floor.position.set(c.x, 0, c.z);
    // the mat under everything, a margin past it, a few shades off the pane; the rim light behind the scene
    mat.scale.set(sz.x + 260, sz.z + 260, 1); mat.position.set(c.x, 0.2, c.z);
    mat.material.color.set(mine.dark ? 0x2e2f34 : 0xeceaf2);
    rim.position.set(c.x - r, r * 0.6, c.z - r); rim.target.position.copy(c); rim.intensity = mine.dark ? 1.4 : 0.5;
    sun.position.set(c.x - r * 0.5, r * 1.3, c.z - r * 0.35); sun.target.position.copy(c);
    Object.assign(sun.shadow.camera, { left: -r * 0.8, right: r * 0.8, top: r * 0.8, bottom: -r * 0.8, near: 1, far: r * 4 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  /* ---------- the camera ---------- */
  function placeCamera() {
    camera.position.copy(view.target).addScaledVector(ISO, 20000);
    camera.up.set(0, 1, 0); camera.lookAt(view.target);
    const w = host.clientWidth || 1, h = host.clientHeight || 1, fh = view.frameH / view.zoom, fw = fh * (w / h);
    Object.assign(camera, { left: -fw / 2, right: fw / 2, top: fh / 2, bottom: -fh / 2 });
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function frame() {
    const b = view.box, pts = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z));
    view.target.copy(b.getCenter(new THREE.Vector3())); view.zoom = 1; view.frameH = 1;
    placeCamera();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { const q = p.clone().applyMatrix4(camera.matrixWorldInverse); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const aspect = (host.clientWidth || 1) / (host.clientHeight || 1);
    // margins for the pills: wider on the right (the xN labels) and the left (the spool labels)
    // more room below than above: the small parts' pills gather at the bottom of the line
    view.frameH = Math.max((y1 - y0) * 1.24, ((x1 - x0) * 1.3) / aspect);
    view.target.add(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 - (y1 - y0) * 0.05, 0).applyQuaternion(camera.quaternion));
    draw();
  }

  /* ---------- the labels: pills placed together each draw ---------- */
  const toScreen = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * host.clientWidth, y: (1 - p.y) / 2 * host.clientHeight }; };
  function pill(lines, cls) {
    const el = document.createElement('div');
    el.className = 'pf3-pill' + (cls ? ' ' + cls : '');
    lines.forEach((t, i) => { const s = document.createElement(i ? 'small' : 'b'); s.textContent = t; el.appendChild(s); });
    overlay.appendChild(el);
    return el;
  }
  function labels() {
    overlay.replaceChildren(); leaders.replaceChildren();
    if (!input || !plan) return;
    const { flow, labelOf, gramsText } = input;
    const chips = chipNames(flow.filaments);
    const W = host.clientWidth, H = host.clientHeight;
    leaders.setAttribute('viewBox', `0 0 ${W} ${H}`); leaders.setAttribute('width', W); leaders.setAttribute('height', H);
    const placed = parts.map((p) => screenBox(p.box));   // the parts themselves are not covered
    const free = (r) => r.x >= 2 && r.y >= 2 && r.x + r.w <= W - 2 && r.y + r.h <= H - 2 && !placed.some((o) => r.x < o.x + o.w + 3 && r.x + r.w + 3 > o.x && r.y < o.y + o.h + 2 && r.y + r.h + 2 > o.y);
    const at = (el, r) => { el.style.transform = `translate(${Math.round(r.x)}px, ${Math.round(r.y)}px)`; placed.push(r); return r; };
    /* try spots in order; the first free one wins, else the first on-screen one (marked crowded), so no label is ever dropped */
    const place = (el, spots, anchor) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      const rects = spots.map(([x, y, ax]) => ({ x: ax === 'right' ? x - w : ax === 'left' ? x : x - w / 2, y: y - h / 2, w, h }));
      let k = rects.findIndex(free);
      if (k < 0) { k = 0; el.classList.add('crowded'); }
      const r = at(el, rects[k]);
      if (anchor && k > 0) line(anchor, { x: r.x + (spots[k][2] === 'right' ? r.w : 0), y: r.y + r.h / 2 });
      return r;
    };
    // each spool tower's label above it
    for (const t of plan.towers) {
      const fl = flow.filaments.find((x) => x.id === t.id);
      const sub = `${fl.small ? 'small amount' : gramsText(fl.grams)} · ${fl.spools} spool${fl.spools === 1 ? '' : 's'}${fl.recommended > fl.spools ? ` (recommend ${fl.recommended})` : ''}`;
      const el = pill([chips[flow.filaments.indexOf(fl)]], 'spool chip');
      const dot = document.createElement('i'); dot.style.background = input.D(fl.hex); el.prepend(dot);
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${labelOf(fl)}: ${sub}`);
      el.dataset.spool = t.id; el._details = { name: labelOf(fl), sub, hex: input.D(fl.hex) };
      const st = t.stacks[t.stacks.length - 1];
      const top = toScreen(new THREE.Vector3(st.x, STACK * st.n + 10, st.z));
      const side = toScreen(new THREE.Vector3(st.x - FLOOR.SPOOL_D / 2, 0, st.z));
      // above the tower, else beside it, else climbing up and out to the left until a spot is free
      const spots = [[top.x, top.y - 16], [side.x - 8, side.y, 'right']];
      for (let k = 1; k <= 8; k++) spots.push([side.x - 8 - k * 14, side.y - k * 30, 'right'], [top.x - k * 20, top.y - 16 - k * 30]);
      place(el, spots, top);
    }
    // the group grams beside each node
    plan.nodes.forEach((nd, gi) => {
      const g = flow.groups[gi]; if (!nd || !(g.grams > 0)) return;
      // "143 g · mixed" beside its band, not on it (design review #4); its card and the note say the shares are unknown
      /* with one part picked, its group's label tells that part's share, the strand lit back to the spool (Joey: "that number
         should definitely change"), not the trunk's total */
      const picked = focus && focus.part != null && g.parts.includes(focus.part) ? flow.parts[focus.part] : null;
      // the part's share against its trunk's total (Joey: "118g/1.318g?"), one unit at the end to keep it short
      const el = pill([picked ? `${Math.round(picked.grams).toLocaleString('en-US')} / ${gramsText(g.grams)}` : g.multi ? `${gramsText(g.grams)} · mixed` : gramsText(g.grams)], 'group' + (picked ? ' share' : ''));
      if (g.multi) el.title = 'Weighed whole: how much of each colour is not known';
      el.dataset.group = String(gi);
      const a = toScreen(new THREE.Vector3(nd.x - 60, 0, nd.z - nd.tw / 2 - 45)), b = toScreen(new THREE.Vector3(nd.x - 60, 0, nd.z + nd.tw / 2 + 45));
      place(el, [[a.x, a.y - 12], [b.x, b.y + 12], [a.x - 70, a.y - 30], [b.x - 70, b.y + 30], [a.x - 140, a.y - 48], [b.x - 140, b.y + 48]]);
    });
    // each part's xN on the floor beside it, sliding out along the floor with a leader only when it must
    for (const p of parts) {
      const fp = flow.parts[p.part], floored = fp.grams * plan.scale < plan.minW;
      const sub = [floored || fp.unpriced ? (fp.unpriced ? 'no estimate' : gramsText(fp.grams)) : null].filter(Boolean).join(' · ');   // no size note here (Joey: it "makes the text bubble much larger"); the card and the hover name say it
      const have = input.done ? input.done[p.part] : 0, all = input.done && have >= fp.qty;
      const el = pill([all ? `✓ ×${fp.qty}` : have ? `${have}/${fp.qty}` : `×${fp.qty}`, ...(sub ? [sub] : [])], (all ? 'done ' : '') + 'qty' + (p.display > 1.01 ? ' enlarged' : '') + (fp.qty === 1 && !sub ? ' one' : ''));   // a lone ×1 steps back (design review: 13 of 18 pills said ×1)
      el.dataset.part = String(p.part);
      // a keyboard way in to every part (design review #5): Enter or Space opens its card
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${input.nameOf ? input.nameOf(fp) : fp.name} ×${fp.qty}: details`);
      const anchor = toScreen(new THREE.Vector3(p.box.max.x, 0, p.cz));
      const spots = [];
      for (let k = 0; k < 9; k++) { const s = toScreen(new THREE.Vector3(p.box.max.x + 24 + k * 90, 0, p.cz)); spots.push([s.x, s.y, 'left']); }
      // a small part in a crowd: a lane just below or above its slide (the second lane of the sketches)
      for (let k = 0; k < 6; k++) { const s = toScreen(new THREE.Vector3(p.box.max.x + 60 + k * 90, 0, p.cz)); spots.push([s.x, s.y + 24, 'left'], [s.x, s.y - 24, 'left']); }
      // and, in a tight cluster, the other side of the part and the floor below it
      const lft = toScreen(new THREE.Vector3(p.box.min.x - 20, 0, p.cz));
      for (let k = 0; k < 6; k++) spots.push([lft.x - k * 30, lft.y + k * 22, 'right'], [anchor.x + k * 26, anchor.y + 30 + k * 26, 'left']);
      place(el, spots, anchor);
    }
  }
  /* THE SPOOL CHIP'S DETAILS: a popover beside the chip on hover or focus, pinned by a click (touch's way in); the chip never
     grows, so it cannot push a label (Astra 01a252b5) */
  const popEl = document.createElement('div');
  popEl.className = 'pf3-pop'; popEl.hidden = true; host.appendChild(popEl);
  let pinned = null;
  function showPop(chip, pin = false) {
    const d = chip._details; if (!d) return;
    if (pin) pinned = chip.dataset.spool;
    popEl.replaceChildren();
    const h = document.createElement('b'); h.textContent = d.name;
    const i = document.createElement('i'); i.style.background = d.hex; h.prepend(i);
    const sm = document.createElement('small'); sm.textContent = d.sub;
    popEl.append(h, sm); popEl.hidden = false;
    const W = host.clientWidth, cr = chip.getBoundingClientRect(), hr = host.getBoundingClientRect(), pw = popEl.offsetWidth, ph = popEl.offsetHeight;
    let x = cr.right - hr.left + 8; if (x + pw > W - 4) x = cr.left - hr.left - pw - 8;
    const y = Math.min(Math.max(4, cr.top - hr.top + cr.height / 2 - ph / 2), host.clientHeight - ph - 4);
    popEl.style.transform = `translate(${Math.round(Math.max(4, x))}px, ${Math.round(y)}px)`;
  }
  const hidePop = () => { if (!pinned) popEl.hidden = true; };
  overlay.addEventListener('mouseover', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c) showPop(c); });
  overlay.addEventListener('mouseout', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c && !c.contains(e.relatedTarget)) hidePop(); });
  overlay.addEventListener('focusin', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c) showPop(c); });
  overlay.addEventListener('focusout', () => hidePop());
  overlay.addEventListener('keydown', (e) => {
    const c = e.target.closest && e.target.closest('.pf3-pill.chip');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (pinned === c.dataset.spool) { pinned = null; popEl.hidden = true; focusOn(null); } else { showPop(c, true); focusOn({ spool: c.dataset.spool }); } }
    if (e.key === 'Escape') { pinned = null; popEl.hidden = true; focusOn(null); }
  });
  overlay.addEventListener('click', (e) => {
    const c = e.target.closest && e.target.closest('.pf3-pill.chip');
    if (!c) return;
    if (pinned === c.dataset.spool) { pinned = null; popEl.hidden = true; focusOn(null); } else { showPop(c, true); focusOn({ spool: c.dataset.spool }); }
  });
  /* after a redraw (a pan or zoom moves the chips), a pinned popover follows its chip */
  function refreshPop() {
    if (!pinned) { popEl.hidden = true; return; }
    const c = overlay.querySelector(`.pf3-pill.chip[data-spool="${CSS.escape(pinned)}"]`);
    if (c) showPop(c); else { pinned = null; popEl.hidden = true; }
  }

  /* THE SPOTLIGHT (design review #1: a click opened the card, but nothing in the scene said what was picked). A part: it, its
     branch, its group's trunk and hairlines, and the spools they come from stay lit; the rest dims. A spool chip: everything
     that filament prints. Cleared by a click on the floor, Escape or closing the card. The parts share the stage's materials,
     so a dimmed part wears a see-through copy (cached per material) and gets its own back after */
  let focus = null;
  const dimCache = new Map();
  const dimOf = (m, level = 0.14) => { const k = `${m.uuid}|${level}`; let d = dimCache.get(k); if (!d) { d = m.clone(); d.transparent = true; d.opacity = level; d.depthWrite = false; dimCache.set(k, d); } return d; };
  function related() {
    if (!focus || !input || !plan) return null;
    const { flow } = input;
    const r = { parts: new Set(), groups: new Set(), branches: new Set(), spools: new Set(), hairs: new Set() };
    if (focus.part != null) {
      const gi = flow.groups.findIndex((g) => g.parts.includes(focus.part)); if (gi < 0) return null;
      r.parts.add(focus.part); r.groups.add(gi); r.branches.add(focus.part);
      for (const id of flow.groups[gi].ids) { r.spools.add(id); r.hairs.add(`${gi}|${id}`); }
    } else if (focus.spool != null) {
      flow.groups.forEach((g, gi) => { if (!g.ids.includes(focus.spool)) return; r.groups.add(gi); for (const pi of g.parts) { r.parts.add(pi); r.branches.add(pi); } r.hairs.add(`${gi}|${focus.spool}`); });
      r.spools.add(focus.spool);
    }
    return r;
  }
  function setDim(obj, dim, level = 0.14) {
    obj.traverse((m) => {
      if (!m.material || Array.isArray(m.material) || m.material.colorWrite === false) return;
      if (m.isLineSegments) { if (m.userData.opacity == null) m.userData.opacity = m.material.opacity; m.material.transparent = true; m.material.opacity = dim ? Math.min(0.08, level) : m.userData.opacity; return; }   // the original kept before the first dim (Sol 01a25304)
      if (!m.isMesh) return;
      if (m.userData.partOf != null && !m.userData.ownMat) {   // a part: swap to the shared material's see-through copy
        if (dim && m.userData.lit && m.userData.litLevel !== level) { m.material = m.userData.lit; m.userData.lit = null; }
        if (dim && !m.userData.lit) { m.userData.lit = m.material; m.material = dimOf(m.material, level); m.userData.litLevel = level; }
        else if (!dim && m.userData.lit) { m.material = m.userData.lit; m.userData.lit = null; }
        return;
      }
      if (m.userData.baseOpacity == null) m.userData.baseOpacity = m.material.opacity;
      m.material.transparent = dim || m.userData.baseOpacity < 1; m.material.opacity = dim ? Math.min(level, m.userData.baseOpacity) : m.userData.baseOpacity;
      m.material.depthWrite = !dim && m.userData.baseOpacity >= 1; m.material.needsUpdate = true;
    });
  }
  function applyFocus() {
    const r = related();
    /* TICKING PARTS OFF (design review): with Track my build on, a part whose pieces are all in hand, and its branch, fade to
       about a third; a spotlight overrides it */
    const doneAll = (pi) => !!(input && input.done && input.done[pi] >= input.flow.parts[pi].qty);
    for (const o of world.children) {
      if (!r && o.userData.shareOf != null) { o.visible = false; continue; }
      let lit = true;
      if (r) {
        if (o.userData.shareOf != null) { o.visible = !!(focus && focus.part === o.userData.shareOf); continue; }
        // a picked part lights its own strand, not its group's whole trunk; a picked spool lights the trunks it feeds
        if (o.userData.band) { const b = o.userData.band; lit = b.kind === 'trunk' ? r.groups.has(b.group) && focus.part == null : r.branches.has(b.part); }
        else if (o.userData.hair) lit = r.hairs.has(`${o.userData.hair.group}|${o.userData.hair.id}`);
        else if (o.userData.spoolOf != null) lit = r.spools.has(o.userData.spoolOf);
        else { let pi = null; o.traverse((c) => { if (pi == null && c.userData.partOf != null) pi = c.userData.partOf; }); if (pi != null) lit = r.parts.has(pi); }
      }
      if (!r) { let pi = o.userData.band ? (o.userData.band.kind === 'branch' ? o.userData.band.part : null) : null; if (pi == null && !o.userData.band && !o.userData.hair && o.userData.spoolOf == null) o.traverse((c) => { if (pi == null && c.userData.partOf != null) pi = c.userData.partOf; }); setDim(o, pi != null && doneAll(pi), 0.33); continue; }
      setDim(o, !lit);
    }
    leaders.style.opacity = r ? '0.25' : '';
    overlay.querySelectorAll('.pf3-pill').forEach((el) => {
      let lit = true;
      if (r) lit = el.dataset.part != null ? r.parts.has(Number(el.dataset.part)) : el.dataset.spool != null ? r.spools.has(el.dataset.spool) : el.dataset.group != null ? r.groups.has(Number(el.dataset.group)) : true;   // with a part picked, its group's label carries that part's share and stays lit
      el.classList.toggle('dim', !lit);
    });
  }
  function focusOn(sel) { focus = sel && (sel.part != null || sel.spool != null) ? sel : null; applyFocus(); draw(); }

  function screenBox(b) {
    const xs = [], ys = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const s = toScreen(new THREE.Vector3(x, y, z)); xs.push(s.x); ys.push(s.y); }
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  }
  function line(a, b) {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', a.x); l.setAttribute('y1', a.y); l.setAttribute('x2', b.x); l.setAttribute('y2', b.y);
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', a.x); c.setAttribute('cy', a.y); c.setAttribute('r', 2);
    leaders.append(l, c);
  }

  /* ---------- drawing, on demand ---------- */
  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; placeCamera(); renderer.render(scene, camera); labels(); refreshPop(); if (focus) applyFocus(); });
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    draw();
  }

  /* ---------- pan, zoom, pick ---------- */
  const axes = () => [new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)];
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, t: view.target.clone() }; canvas.setPointerCapture(e.pointerId); });
  /* a part under the pointer names itself (design review: the parts carry no names, so without this a part was a puzzle until
     clicked); one raycast a frame at most, only while not dragging */
  let hoverQueued = false, hoverEv = null;
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      hoverEv = e;
      if (!hoverQueued) { hoverQueued = true; requestAnimationFrame(() => { hoverQueued = false; hover(hoverEv); }); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    const per = (view.frameH / view.zoom) / host.clientHeight, [right, up] = axes();
    view.target.copy(drag.t).addScaledVector(right, -dx * per).addScaledVector(up, dy * per);
    draw();
  });
  function hover(e) {
    if (!e || !input) return;
    const rect = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(parts.map((p) => p.obj), true)[0];
    const i = hit ? hit.object.userData.partOf : null;
    canvas.style.cursor = i != null ? 'pointer' : '';
    const pi = i != null ? parts.find((q) => q.part === i) : null;
    canvas.title = pi && input.nameOf ? `${input.nameOf(input.flow.parts[i])} ×${input.flow.parts[i].qty}${pi.display > 1.01 ? ` (shown ${pi.display.toFixed(1)}× life size; actual ${displayInfo(pi).dims.join(' × ')} mm)` : ''}` : '';
  }
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(parts.map((p) => p.obj), true)[0];
    if (hit && onPick) {
      const p = parts.find((q) => q.part === hit.object.userData.partOf), b = screenBox(p.box);
      onPick(p.part, { left: rect.left + b.x, top: rect.top + b.y, right: rect.left + b.x + b.w, bottom: rect.top + b.y + b.h }, displayInfo(p));
    } else { focusOn(null); pinned = null; popEl.hidden = true; if (onEmpty) onEmpty(); }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left - rect.width / 2, py = e.clientY - rect.top - rect.height / 2;
    const before = (view.frameH / view.zoom) / rect.height;
    view.zoom = Math.min(8, Math.max(0.6, view.zoom * Math.exp(-e.deltaY * 0.0015)));
    const after = (view.frameH / view.zoom) / rect.height, [right, up] = axes();
    view.target.addScaledVector(right, px * (before - after)).addScaledVector(up, -py * (before - after));   // zoom about the pointer
    draw();
  }, { passive: false });
  // an xN pill is a target too (Astra 01a2522d: a hidden part gets a selectable proxy)
  overlay.addEventListener('keydown', (e) => {
    const el = e.target.closest && e.target.closest('.pf3-pill.qty');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
  });
  overlay.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.pf3-pill.qty');
    if (!el || !onPick) return;
    const r = el.getBoundingClientRect();
    onPick(Number(el.dataset.part), { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, displayInfo(parts.find((q) => q.part === Number(el.dataset.part))));
  });

  return {
    canvas,
    async draw(next) {
      const first = !plan;
      // a redraw starts unspotlit: the build may have changed under a picked part or spool (Sol 01a25304)
      focus = null; pinned = null; popEl.hidden = true;
      input = next;
      resize();
      await build();
      if (input !== next) return;
      applyFocus();
      if (first) frame(); else draw();
    },
    frame, resize,
    focus: (sel) => focusOn(sel),
    destroy() { clear(); for (const d of dimCache.values()) d.dispose(); for (const eg of edgeCache.values()) eg.dispose(); popEl.remove(); renderer.dispose(); canvas.remove(); overlay.remove(); leaders.remove(); input = null; },
  };
}
