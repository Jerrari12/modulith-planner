/* WORDS THAT READ AS A PART (the Labels typing prototype, L6 step 1 of the full pass, 2026-12-12; behind ?labelread=1).
   "M3 8 socket" typed on a drawer reads as a socket cap M3 x 8, and the drawer can take the PART label the Part Picker would
   send for it: the size big, SHCS beside it, laid out by the part-label layout. Words that read as no part stay the plain
   label they are today.

   The reading is the Part Picker's own reader, js/vendor/findparse.js with its js/vendor/units.js, copied byte for byte from
   the Picker repo (GEN2 Part Picker, js/, last changed there at cd06bad7; test/label-typed.test.mjs compares the copies when
   the Picker is checked out beside this repo). It turns words into ranked CANDIDATES (family, type, size, length) and nothing
   else. This file turns a candidate into a part-picker-label-item/1, the Picker's label item, with the Picker's own printed
   words (its js/labelitem.js TYPE_SHORT, trimmed to the families offered here) and its size form (js/units.js threadText:
   M5, M8 × 1 for a fine pitch; js/labelitem.js valueFields: the length as "× 8"). What the Picker's record would add and a
   typed reading cannot know - the material, the grade, the finish - is left out, as the Picker leaves out what a record
   does not hold: its default pins are the type and the material, and the material prints nothing until it is chosen.

   What is NOT here yet (step 2, after Joey has tried this): ranges ("M3 socket, 6 to 12" filling the next drawers), inch
   sizes, the other families, layouts, and any change to what a build stores - the item is the same shape a Picker label
   already stores, marked `typed` with the words it came from so the panel can offer them for retyping. */
import { readFind, readerContext } from './vendor/findparse.js';

export const PART_ITEM_SCHEMA = 'part-picker-label-item/1';

/* The thread pitches the reader tells a pitch from a length with (M8x1.25 a pitch, M3x8 a length): ISO metric coarse M1.6 to
   M12 and the ISO 262 fine pitches to M12, trimmed from the Picker's data/bd_standards.json coarse_series and
   data/own_tables.json fine_pitches (both "verified" there against two public sources). Inch sizes are not offered yet. */
const COARSE = [[1.6, 0.35], [2, 0.4], [2.5, 0.45], [3, 0.5], [3.5, 0.6], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75]];
const FINE = [[2, 0.25], [2.5, 0.35], [3, 0.35], [4, 0.5], [5, 0.5], [6, 0.75], [8, 0.75], [8, 1], [10, 0.75], [10, 1], [10, 1.25], [12, 1], [12, 1.25], [12, 1.5]];
const CTX = readerContext({ bd: { coarse_series: COARSE.map(([diameter, pitch]) => ({ diameter, pitch })) },
  own: { fine_pitches: FINE.map(([diameter, pitch]) => ({ diameter, pitch })), unified_series: [] } });
const coarseOf = new Map(COARSE);

/* What prints for each type (the Picker's TYPE_SHORT, each form measured there to fit beside STEEL on the EdgeLabel face), and
   what the chip calls it. Only these families are offered; another reading stays plain words. */
const TYPES = {
  screw: { 'socket-cap': ['SHCS', 'Socket cap'], button: ['BHCS', 'Button head'], countersunk: ['FHCS', 'Countersunk'], hex: ['HEX BOLT', 'Hex bolt'],
    pan: ['PAN HEAD', 'Pan head'], cheese: ['CHEESE HD', 'Cheese head'] },
  setscrew: { 'hex-socket-set': ['SET SCREW', 'Set screw'] },
  nut: { hex: ['NUT', 'Hex nut'], thin: ['JAM NUT', 'Jam nut'], 'nylon-thin': ['THIN NYLOC', 'Thin nyloc nut'], 'nylon-regular': ['NYLOC', 'Nyloc nut'],
    flange: ['FLG NUT', 'Flange nut'], square: ['SQ NUT', 'Square nut'], 'square-thin': ['THIN SQ NUT', 'Thin square nut'], cap: ['CAP NUT', 'Cap nut'] },
  washer: { plain: ['WASHER', 'Washer'], large: ['LG WASHER', 'Large washer'], 'extra-large': ['XL WASHER', 'Extra-large washer'],
    small: ['SM WASHER', 'Small washer'], spring: ['SPLIT LW', 'Split lock washer'], 'tooth-internal': ['TOOTH LW', 'Tooth lock washer'] },
  springwasher: { split: ['SPLIT LW', 'Split lock washer'], wave: ['WAVE LW', 'Wave washer'], conical: ['CONICAL LW', 'Conical washer'] },
  insert: { 'heat-set': ['HEAT-SET', 'Heat-set insert'], 'press-in': ['PRESS-IN', 'Press-in insert'], 'self-tapping': ['SELF-TAP', 'Self-tapping insert'] },
  tnut: { 'drop-in-hammer': ['DROP-IN', 'Drop-in T-nut'], 'roll-in': ['ROLL-IN', 'Roll-in T-nut'], 'sliding-t': ['SLIDING', 'Sliding T-nut'], 'two-hole': ['T-PLATE', 'T-plate'] },
};
const NEEDS_LENGTH = new Set(['screw', 'setscrew']);   // a screw's label is its size AND its length (the Picker marks it not ready without one)
const num = (v) => String(+(+v).toFixed(3));

/* A candidate as a label item, or null when this prototype does not offer it as a part (another family or type, an inch size,
   no size, a screw with no length). `words` is what was typed. */
export function itemOf(c, words) {
  const t = c && TYPES[c.family] && TYPES[c.family][c.head];
  if (!t || c.system !== 'metric' || !(Number(c.thread) > 0)) return null;
  if (NEEDS_LENGTH.has(c.family) && !(Number(c.length) > 0)) return null;
  const fine = c.pitch != null && Number(c.pitch) > 0 && coarseOf.get(Number(c.thread)) !== Number(c.pitch);
  const fields = [`M${num(c.thread)}${fine ? ` × ${num(c.pitch)}` : ''}`];
  if (NEEDS_LENGTH.has(c.family)) fields.push(`× ${num(c.length)}`);
  const [print, name] = t;
  const item = {
    schema: PART_ITEM_SCHEMA,
    id: `typed-${c.family}-${c.head}-m${num(c.thread)}${fine ? `x${num(c.pitch)}` : ''}${NEEDS_LENGTH.has(c.family) ? `-${num(c.length)}` : ''}`.slice(0, 64),
    family: c.family, head: c.head, units: 'mm',
    fields, value_missing: [],
    attributes: [{ path: 'head', text: print, meaning: name }],
    pinned: ['head'], pinned_by_priority: ['head'], optional: [],
    pinned_unprinted: [{ path: 'material.base', why: 'not recorded' }], pins_explicit: false,
    typed: String(words).trim().slice(0, 40),   // the words it was read from: the panel offers them again for retyping
  };
  return item;
}

/* the chip's name for an item: "Socket cap · M3 × 8" */
export const chipOf = (item) => `${item.attributes[0].meaning} · ${item.fields.join(' ')}`;

/* What typed words read as: { parts: [{ item, chip }], hint } - parts empty when they read as no part this offers (the words
   stay a plain label). `hint` says why a near miss is not a part, or null. At most three parts, in the reader's order. */
export function readTyped(words) {
  const r = readFind(words, CTX);
  const parts = [], seen = new Set();
  for (const c of r.candidates) {
    const item = itemOf(c, words);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id); parts.push({ item, chip: chipOf(item) });
    if (parts.length === 3) break;
  }
  let hint = null;
  if (!parts.length && r.candidates.length) {
    const c = r.candidates[0];
    const t = TYPES[c.family] && TYPES[c.family][c.head];
    if (c.system !== 'metric') hint = 'Inch sizes come later: these stay words for now';
    else if (t && !(Number(c.thread) > 0)) hint = `Add a size, as in M3 ${t[1].toLowerCase()}, for a part label`;
    else if (t && NEEDS_LENGTH.has(c.family) && !(Number(c.length) > 0)) hint = `Add a length, as in M${num(c.thread)} x 8, for a part label`;
  }
  return { parts, hint };
}
