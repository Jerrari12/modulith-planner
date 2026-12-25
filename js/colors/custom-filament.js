/* A FILAMENT OF THE VISITOR'S OWN (2026-12-08; Joey, 2026-12-07: "someone has a spool the planner does not list").
   A palette entry may carry a `custom` block that says what the catalog cannot:

     { name: 'Sunlu Silk Copper', hex: '#b8733a', custom: { v: 1, material: 'PLA', sheen: 'silk' } }
     { name: 'Galaxy Night',      hex: '#1b1d2a', custom: { v: 1, material: 'PLA', sheen: 'none', flake: 'gold' } }

   `flake` is 'silver', 'gold' or a '#rrggbb' of the visitor's own. SILVER AND WHITE ARE ONE (Joey, 2026-12-08: "merge into
   silver"): on the model the two looked the same, because a flake's tint is brightened to full and two near-whites differ
   only by a faint hue. 'white', which the first day's form offered, is read as 'silver' wherever it arrives (a saved list,
   a link, a file), so nothing saved then opens differently.

   TWO INDEPENDENT FIELDS, NOT ONE FINISH WORD: `sheen` says silk or not, a `flake` being present says glitter, so a silk
   filament with glitter is both and needs no new format.

   THE CATALOG WINS. An entry whose name is a catalog label never keeps a `custom` block (customOf), so nobody can share a
   "Panchroma Silk Gold" that renders as glitter, and a catalog filament's finish and material are the catalog's alone.

   One module, read by every cleaner (the stage's palette, the look, an uploaded scheme, a stripe's spool, the label
   defaults), by the model's finish (part-material.js through main.js) and by the swatches, so the five cannot drift and
   the model and the swatch agree. It reads the catalog and nothing else; no DOM, no three. */
import { FILAMENT_DB, finishOfLabel } from '../filament-db.js';

export const CUSTOM_MATERIALS = Object.freeze(['PLA', 'PETG', 'TPU', 'ASA', 'ABS', 'Other']);
export const FLAKE_WORDS = Object.freeze(['silver', 'gold']);
const FLAKE_ALIAS = Object.freeze({ white: 'silver' });   // the first day's "White": the same flakes
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const plain = (v) => Object.prototype.toString.call(v) === '[object Object]';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const CATALOG = new Map(FILAMENT_DB.flatMap((b) => b.colors.map((c) => [String(c.label).toLowerCase(), c.url])));
const keyOf = (name) => String(name ?? '').trim().toLowerCase();
/** Is this name one the catalog sells? Case and outer spaces do not make a new filament. */
export const isCatalogLabel = (name) => CATALOG.has(keyOf(name));

/** `out`, a filament being cleaned, with its shop page if `src` came with a link: THE CATALOG'S PAGE FOR THAT NAME, and none for
    a name the catalog does not sell. Never the link itself: a build link, a look or a scheme can come from anybody, and one that
    named its own page under a real filament's name put a stranger's address behind our Buy button (found 2026-12-25). */
export function shopLink(out, src) {
  const url = typeof src.url === 'string' && CATALOG.get(keyOf(out.name));
  if (url) out.url = url;
  return out;
}

/** The `custom` block, cleaned, or null. A missing or unknown material is PLA and a missing or unknown sheen is none;
    a bad flake drops the flake alone; anything that is not a plain object of version 1 is no block at all. Own
    properties only, so a crafted prototype says nothing. */
export function cleanCustom(c) {
  if (!plain(c) || !own(c, 'v') || c.v !== 1) return null;
  const material = own(c, 'material') && CUSTOM_MATERIALS.includes(c.material) ? c.material : 'PLA';
  const out = { v: 1, material, sheen: own(c, 'sheen') && c.sheen === 'silk' ? 'silk' : 'none' };
  const raw = own(c, 'flake') ? c.flake : null;
  const fl = typeof raw === 'string' && own(FLAKE_ALIAS, raw) ? FLAKE_ALIAS[raw] : raw;
  if (typeof fl === 'string') {
    if (FLAKE_WORDS.includes(fl)) out.flake = fl;
    else if (HEX6.test(fl)) out.flake = fl.toLowerCase();
  }
  return out;
}

/** An entry's own `custom` block, cleaned: null for a catalog label (the catalog wins), for no entry and for a bad block. */
export function customOf(entry) {
  if (!entry || typeof entry !== 'object' || isCatalogLabel(entry.name)) return null;
  return cleanCustom(entry.custom);
}

/** What a cleaner adds to the entry it is building: the block when the entry has a good one, and then NO link (a filament
    of the visitor's own has no shop page in v1). Returns `out`. */
export function carryCustom(out, src) {
  const c = customOf({ name: out.name, custom: src && typeof src === 'object' ? src.custom : null });
  if (c) { out.custom = c; delete out.url; }
  return out;
}

/** A filament as the palette stores it, from whatever a control hands over: { name, hex }, then its `custom` block or
    else its shop page (shopLink). Every write into the palette goes through here, so a pick cannot lose the block. */
export function entryOf(f) {
  return carryCustom(shopLink({ name: f.name, hex: f.hex }, f), f);
}

/** The finish an entry draws, as { silk, glitter, flake }: the catalog's for a catalog label (one family, its flakes the
    catalog's own tint), else the entry's own block. A bare name (a string) is read as an entry with that name. */
export function finishOf(entry) {
  if (typeof entry === 'string') entry = { name: entry };
  const name = entry && typeof entry === 'object' ? entry.name : null;
  const cat = name ? finishOfLabel(name) : null;
  if (cat) return { silk: cat === 'silk', glitter: cat === 'glitter', flake: null };
  const c = customOf(entry);
  return { silk: !!c && c.sheen === 'silk', glitter: !!(c && c.flake), flake: (c && c.flake) || null };
}

/** The material an entry of the visitor's own says it is, or null (a catalog label's material is the catalog's). */
export const materialOf = (entry) => { const c = customOf(entry); return c ? c.material : null; };

/** A short stable word for an entry's own finish, for a cache key beside its name and hex: '' for none. */
export function finishKey(entry) {
  const c = customOf(entry);
  return c ? (c.sheen === 'silk' ? 's' : '') + (c.flake ? 'g' + c.flake : '') : '';
}

/** Do two entries name the same filament? Name, hex (any case) and the whole own block. */
export function sameFilament(a, b) {
  if (!a || !b) return false;
  const k = (f) => { const c = customOf(f); return c ? `${c.material}|${c.sheen}|${c.flake || ''}` : ''; };
  return a.name === b.name && String(a.hex).toLowerCase() === String(b.hex).toLowerCase() && k(a) === k(b);
}

/* THE FLAKE'S COLOR. A tint is compiled into the program as a define (glitter.js GLITTER_TINT): nothing a frame, and one
   program per distinct tint. So the free color is QUANTISED to steps of 1/8 - near-equal picks share a program and the
   number of programs is bounded - after being normalised so its brightest channel is 1 (a tint colors the glint, it
   does not dim it). Black and near-black cannot be normalised; they are the darkest tint, dim flakes.
   Silver is the common near-white: no define, so it shares the catalog's own glitter program and compiles nothing new.
   Gold is Galaxy Green's, to the digit, so the two share a program. */
const TINTS = Object.freeze({ gold: [1, 0.78, 0.38] });
const glsl = (t) => `vec3( ${t.map((n) => n.toFixed(3)).join(', ')} )`;
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** The flake's tint as three numbers in linear light, or null for the common near-white. */
export function flakeRgb(flake) {
  if (!flake || flake === 'silver' || flake === 'white') return null;
  if (TINTS[flake]) return TINTS[flake];
  if (typeof flake !== 'string' || !HEX6.test(flake)) return null;
  const lin = [1, 3, 5].map((i) => toLinear(parseInt(flake.slice(i, i + 2), 16) / 255));
  const top = Math.max(...lin);
  if (!(top >= 0.02)) return [0.125, 0.125, 0.125];
  return lin.map((v) => Math.round((v / top) * 8) / 8);
}
/** The same as GLSL for the define, or null. */
export const flakeTint = (flake) => { const t = flakeRgb(flake); return t ? glsl(t) : null; };

/** The flake's color for a swatch's specks, as CSS: the word's own, the free color as it is, null for none. */
const FLAKE_CSS = Object.freeze({ silver: '#eef1f7', white: '#eef1f7', gold: '#ffd27a' });
export const flakeCss = (flake) => (!flake ? null : FLAKE_CSS[flake] || (HEX6.test(String(flake)) ? flake : null));
