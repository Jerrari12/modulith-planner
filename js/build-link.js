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

export const PACKED = 'z1.';
export const MAX_JSON = 2 * 1024 * 1024;

const BUILD_RE = /(^#|&)build=([^&]*)/;   // the build parameter of a hash, first in it or after another parameter
export const isPacked = (v) => typeof v === 'string' && v.startsWith(PACKED);

/* the plain form, exactly as the planner has always written and read it */
export const plainOf = (json) => btoa(unescape(encodeURIComponent(json)));
const unplain = (v) => decodeURIComponent(escape(atob(decodeURIComponent(v))));

const b64url = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (s) => { if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url'); const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; };

/* JSON -> the shortest value for the address: packed when the browser can, the record is not over the cap, and packing
   makes it shorter; else plain */
export async function packJson(json) {
  const plain = plainOf(json);
  if (typeof CompressionStream !== 'function') return plain;
  try {
    const bytes = new TextEncoder().encode(json);
    if (bytes.length > MAX_JSON) return plain;   // a packed link its own reader would refuse (Sol 01a22f90)
    const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const value = PACKED + b64url(z);
    return value.length < plain.length ? value : plain;
  } catch { return plain; }
}

/* a value from the address, packed or plain -> JSON. Throws on a value that is cut short, damaged or too large */
export function unpackValue(value) {
  if (!isPacked(value)) return unplain(value);
  let v = value.slice(PACKED.length);
  try { v = decodeURIComponent(v); } catch { /* not percent-encoded */ }
  const json = new TextDecoder('utf-8', { fatal: true }).decode(inflateRaw(unb64url(v), MAX_JSON));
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
