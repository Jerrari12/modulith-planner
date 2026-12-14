/* BUILD LINKS, PACKED (2026-11-30). The address holds the whole build as `#build=<value>`, and Share copies the address.
   Until now the value was always the record's JSON in base64 (`btoa(unescape(encodeURIComponent(json)))`), about 1.37
   characters of link per character of record, so a 50-unit build made a link of about 6,000 characters: past the 2,000 a
   chat message holds (a visitor's link arrived cut at exactly 2,000 and could not open).

   A packed value is `z1.` + the JSON deflated (raw deflate) in base64url: about a fifth of the plain length on a large
   build. The plain form stays valid forever. Every plain value is base64 of a JSON object, so it starts `eyJ` and never
   holds a `.`; a value starting `z1.` can only be a packed one.

   HOW THE PAGE USES IT. Unpacking is synchronous (js/inflate-raw.js; the reason is there), so js/link-boot.js, imported by
   js/boot.js before app.js, replaces a packed value in the address by its plain form before any other module runs: every
   reader of the address works exactly as it did, and the boot's order is unchanged. Packing uses the browser's own
   CompressionStream, which is asynchronous; it runs after the boot and after every write of the address (the store's save)
   and replaces the value only if the address still holds what it read, so a slower pack of an older save can never
   overwrite a newer one. A browser without CompressionStream keeps writing plain links, and still opens packed ones.

   A packed value that will not unpack (cut short, damaged) is left in the address as it came: the readers then fail on it
   exactly as on a damaged plain link, and the page says the link is damaged or truncated. A record over MAX_JSON bytes is
   never packed, and unpacking stops there, so a crafted link cannot inflate into a page-sized allocation.

   The address functions take the page's location and history as arguments (defaulting to the window's) so they run under
   node. */
import { inflateRaw } from './inflate-raw.js';

export const PACKED = 'z1.';    // the record's JSON, deflated
export const PACKED2 = 'z2.';   // the record laid out compactly (below), then deflated: about half of z1 on a large build
export const MAX_JSON = 2 * 1024 * 1024;

/* THE CODE'S FORM (2026-12-14, the MODULITH logo on every phone code). q1. and q2. are z1. and z2. with the same deflated
   bytes written in base 42 instead of base64url: two bytes in three characters of B42, every one of them in the QR code's
   alphanumeric set (js/rules/qr.js ALNUM) and legal as it is in an address's fragment (no space, no %, no +). A code holds
   those characters at 5.5 bits each where base64url costs 8 bits for 6, so the build takes about a fifth fewer of the
   code's bits; that pays for the level a logo needs. Only the phone code is written this way (js/ui/send-panel.js): the
   link copied, shared or mailed stays z2. Every reader below takes them as it takes z1 and z2, so the boot turns the
   code's link into the plain form like any other.
   ⚠ B42 IS FROZEN: a code already scanned reads by it. */
export const QR1 = 'q1.', QR2 = 'q2.';
export const B42 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*-./:';

const BUILD_RE = /(^#|&)build=([^&]*)/;   // the build parameter of a hash, first in it or after another parameter
export const isPacked = (v) => typeof v === 'string' && [PACKED, PACKED2, QR1, QR2].some((p) => v.startsWith(p));

/* THE z2 LAYOUT (2026-11-30). Every key of the record spelled out on every unit is what z1 still carries after deflate
   (two thirds of a 56-unit link was its units). z2 writes the same record as one JSON array:
     [2, mask, ...the values of the KEYS present, in KEYS order, extras?]
   mask has bit i set when KEYS[i] is present; extras, when present, is [[key, value], ...] for keys after them that
   KEYS does not know (a field the planner adds later). Two values are laid out further:
     placed           -> [flat, more]: flat holds 7 numbers a unit, [id - previous id, x, y, w, hh, fill, shelves], with
                         fill an index into FILLS (or the fill's own string); more is { unitIndex: [[key, value], ...] }
                         for each unit's further keys (label, name, closure, variant, partsLayout, ...), in order
     removedStoppers  -> "<id>:<col>" keys as numbers id * 8 + col, each less the one before
   ⚠ BOTH LISTS ARE FROZEN. A z2 link already shared reads by them forever: never reorder, rename or remove an entry.
   A new field needs no change here (it rides in extras); a new layout would be z3, with z1 and z2 still read.

   z2 is only ever written when the reader gives back the record's JSON character for character (packJson checks), so
   a record it cannot lay out exactly (keys in another order, a unit without shelves, an odd stopper key) falls back to
   z1 and costs length, never correctness. */
const KEYS = ['mount', 'length', 'printer', 'customBed', 'spaceW', 'spaceH', 'faceStyle', 'doorStyle', 'handleStyle',
  'wallStagger', 'backCover', 'feet', 'buildPlate', 'removedStoppers', 'gridW', 'gridH', 'placed', 'nextId', 'labelStyle',
  'buildId', 'labelList', 'labelAssign', 'sideCovers', 'topCover', 'plateParts', 'labelPalette', 'look', 'railMaxW', 'stripSeed'];
const FILLS = ['decor', 'classic', 'shelf', 'cabinet'];
const UNIT = ['id', 'x', 'y', 'w', 'hh', 'fill', 'shelves'];
const STOPPER_RE = /^(0|[1-9]\d*):([0-7])$/;
const UNITS_MAX = 20000;

function layout(rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
  let mask = 0; const vals = [], extras = [];
  for (const k of Object.keys(rec)) {
    const i = KEYS.indexOf(k);
    if (i < 0) { extras.push([k, rec[k]]); continue; }
    let v = rec[k];
    if (k === 'placed' && Array.isArray(v)) {
      const flat = [], more = {}; let prev = 0;
      v.forEach((u, n) => {
        if (!u || typeof u !== 'object') throw new Error('z2: a unit that is not an object');
        flat.push(u.id - prev, u.x, u.y, u.w, u.hh, FILLS.includes(u.fill) ? FILLS.indexOf(u.fill) : u.fill, u.shelves); prev = u.id;
        const rest = Object.keys(u).filter((key) => !UNIT.includes(key)).map((key) => [key, u[key]]);
        if (rest.length) more[n] = rest;
      });
      v = [flat, more];
    } else if (k === 'removedStoppers' && Array.isArray(v) && v.length && v.every((s) => typeof s === 'string' && STOPPER_RE.test(s))) {
      let prev = 0; v = v.map((s) => { const [, id, col] = STOPPER_RE.exec(s); const n = +id * 8 + +col, d = n - prev; prev = n; return d; });
    }
    mask += 2 ** i; vals.push(v);
  }
  return [2, mask, ...vals, ...(extras.length ? [extras] : [])];
}

function unlayout(a) {
  if (!Array.isArray(a) || a[0] !== 2 || !Number.isSafeInteger(a[1]) || a[1] < 0) throw new Error('z2: not a layout');
  const rec = {}; let at = 2;
  for (let i = 0; i < KEYS.length; i++) {
    if (!(Math.floor(a[1] / 2 ** i) % 2)) continue;
    if (at >= a.length) throw new Error('z2: values missing');
    let v = a[at++]; const k = KEYS[i];
    if (k === 'placed' && Array.isArray(v) && v.length === 2 && Array.isArray(v[0]) && v[1] && typeof v[1] === 'object') {
      const [flat, more] = v;
      if (flat.length % 7 || flat.length / 7 > UNITS_MAX) throw new Error('z2: bad units');
      const units = []; let prev = 0;
      for (let n = 0; n < flat.length / 7; n++) {
        const f = flat.slice(n * 7, n * 7 + 7);
        if (typeof f[0] !== 'number') throw new Error('z2: bad unit id');
        prev += f[0];
        const u = { id: prev, x: f[1], y: f[2], w: f[3], hh: f[4], fill: typeof f[5] === 'number' ? FILLS[f[5]] : f[5], shelves: f[6] };
        const rest = more[n];
        if (rest !== undefined) { if (!Array.isArray(rest)) throw new Error('z2: bad unit fields'); for (const p of rest) { if (!Array.isArray(p) || typeof p[0] !== 'string' || UNIT.includes(p[0])) throw new Error('z2: bad unit field'); Object.defineProperty(u, p[0], { value: p[1], enumerable: true, writable: true, configurable: true }); } }
        units.push(u);
      }
      v = units;
    } else if (k === 'removedStoppers' && Array.isArray(v) && v.length && v.every((d) => typeof d === 'number')) {
      let prev = 0; v = v.map((d) => { prev += d; if (!Number.isSafeInteger(prev) || prev < 0) throw new Error('z2: bad stopper'); return `${Math.floor(prev / 8)}:${prev % 8}`; });
    }
    rec[k] = v;
  }
  if (at < a.length) {
    const extras = a[at++];
    if (!Array.isArray(extras) || at !== a.length) throw new Error('z2: bad extras');
    for (const p of extras) { if (!Array.isArray(p) || typeof p[0] !== 'string' || Object.hasOwn(rec, p[0])) throw new Error('z2: bad extra'); Object.defineProperty(rec, p[0], { value: p[1], enumerable: true, writable: true, configurable: true }); }
  }
  return rec;
}

/* the plain form, exactly as the planner has always written and read it */
export const plainOf = (json) => btoa(unescape(encodeURIComponent(json)));
const unplain = (v) => decodeURIComponent(escape(atob(decodeURIComponent(v))));

const b64url = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (s) => { if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url'); const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; };
/* base 42: each two bytes n = b0 * 256 + b1 as n % 42, (n / 42) % 42, n / 1764 (42^3 = 74088 > 65535); a last lone byte as two */
const b42 = (bytes) => {
  let s = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) { const n = bytes[i] * 256 + bytes[i + 1]; s += B42[n % 42] + B42[Math.floor(n / 42) % 42] + B42[Math.floor(n / 1764)]; }
  if (bytes.length % 2) { const n = bytes[bytes.length - 1]; s += B42[n % 42] + B42[Math.floor(n / 42)]; }
  return s;
};
const unb42 = (s) => {
  if (s.length % 3 === 1) throw new Error('not base 42: a lone character');
  const out = new Uint8Array(Math.floor(s.length / 3) * 2 + (s.length % 3 ? 1 : 0));
  const at = (i) => { const k = B42.indexOf(s[i]); if (k < 0) throw new Error('not base 42'); return k; };
  let o = 0;
  for (let i = 0; i < s.length; i += 3) {
    if (i + 2 < s.length) { const n = at(i) + at(i + 1) * 42 + at(i + 2) * 1764; if (n > 65535) throw new Error('not base 42: past two bytes'); out[o++] = n >> 8; out[o++] = n & 255; }
    else { const n = at(i) + at(i + 1) * 42; if (n > 255) throw new Error('not base 42: past one byte'); out[o++] = n; }
  }
  return out;
};
/* a z1 or z2 value -> the same build in the code's form (q1 or q2); null for a plain value */
export function codeValue(value) {
  if (typeof value !== 'string') return null;
  if (value.startsWith(PACKED)) return QR1 + b42(unb64url(value.slice(PACKED.length)));
  if (value.startsWith(PACKED2)) return QR2 + b42(unb64url(value.slice(PACKED2.length)));
  return null;
}

/* JSON -> the shortest value for the address: packed when the browser can, the record is not over the cap, and packing
   makes it shorter; else plain */
export async function packJson(json) {
  const plain = plainOf(json);
  if (typeof CompressionStream !== 'function') return plain;
  const deflate = async (s) => { const bytes = new TextEncoder().encode(s); if (bytes.length > MAX_JSON) return null; return b64url(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); };
  /* every candidate is opened with the real reader before it is chosen, and kept only if it gives back this JSON exactly:
     whatever the encoder and the reader disagree on (a cap, a layout gap) costs length, never a link that will not open
     (Sol 01a22fce: a record over the cap whose layout fitted under it passed the layout's own check and not the reader's) */
  const opens = (v) => { try { return unpackValue(v) === json; } catch { return false; } };
  let best = plain;
  try {
    const z1 = await deflate(json);   // over the cap: null, a packed link its own reader would refuse (Sol 01a22f90)
    if (z1 !== null && PACKED.length + z1.length < best.length && opens(PACKED + z1)) best = PACKED + z1;
  } catch { /* plain */ }
  try {
    const lay = JSON.stringify(layout(JSON.parse(json)));
    if (lay) {
      const z2 = await deflate(lay);
      if (z2 !== null && PACKED2.length + z2.length < best.length && opens(PACKED2 + z2)) best = PACKED2 + z2;
    }
  } catch { /* z1 or plain */ }
  return best;
}

/* a value from the address, plain, z1, z2, q1 or q2 -> JSON. Throws on a value that is cut short, damaged or too large */
export function unpackValue(value) {
  if (!isPacked(value)) return unplain(value);
  const two = value.startsWith(PACKED2) || value.startsWith(QR2), code = value.startsWith(QR1) || value.startsWith(QR2);
  let v = value.slice(PACKED.length);
  try { v = decodeURIComponent(v); } catch { /* not percent-encoded */ }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(inflateRaw(code ? unb42(v) : unb64url(v), MAX_JSON));
  const json = two ? JSON.stringify(unlayout(JSON.parse(text))) : text;
  if (json.length > MAX_JSON) throw new Error('build link too large');
  JSON.parse(json);   // the whole record or nothing: a value that inflates to something else is damaged
  return json;
}

const swap = (hash, m, value) => hash.slice(0, m.index) + m[1] + 'build=' + value + hash.slice(m.index + m[0].length);
const go = (loc, hist, hash) => hist.replaceState(hist.state, '', `${loc.pathname}${loc.search}${hash}`);

/* the boot's first step (js/link-boot.js): a packed build in the address becomes its plain form. True when it did */
export function unpackAddress(loc = globalThis.location, hist = globalThis.history) {
  try {
    const hash = loc.hash || '', m = BUILD_RE.exec(hash);
    if (!m || !isPacked(m[2])) return false;
    go(loc, hist, swap(hash, m, plainOf(unpackValue(m[2]))));
    return true;
  } catch { return false; }   // left as it came: the readers report the damaged link
}

/* after the boot and after every write of the address: a plain build in it becomes packed, if it still holds that build
   when the packing is done. Resolves true when it packed one */
export async function packAddress(loc = globalThis.location, hist = globalThis.history) {
  try {
    const hash = loc.hash || '', m = BUILD_RE.exec(hash);
    if (!m || !m[2] || isPacked(m[2])) return false;
    let json; try { json = unplain(m[2]); JSON.parse(json); } catch { return false; }   // not a build we can read: leave it
    const value = await packJson(json);
    if (!isPacked(value) || loc.hash !== hash) return false;
    go(loc, hist, swap(hash, m, value));
    return true;
  } catch { return false; }
}

/* synchronous readers: the hash with its build in the plain form (left as it is when there is none or it cannot be
   read), and the record the hash holds (null when there is none or it cannot be read) */
export function plainHash(hash) {
  const m = BUILD_RE.exec(hash || '');
  if (!m || !isPacked(m[2])) return hash;
  try { return swap(hash, m, plainOf(unpackValue(m[2]))); } catch { return hash; }
}
export function recordOf(hash) {
  const m = BUILD_RE.exec(hash || '');
  if (!m) return null;
  try { const raw = JSON.parse(unpackValue(m[2])); return raw && (raw.data || raw); } catch { return null; }
}

if (typeof window !== 'undefined') window.__GEN2_LINK__ = { record: recordOf, plain: plainHash };
