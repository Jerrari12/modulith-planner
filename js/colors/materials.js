/* THE MATERIAL FILTER (Joey, 2026-10-23: "in the color/filament selection on the right side of the screen, should we also
   have a way to filter by material type when applicable?"). The picker's chip row above the filament list: one chip per
   material among the lines offered for the region, "All" first; a chip narrows the brand groups and combines with the
   search box, and the row stays away when the region offers one material only (the feet are TPU alone).

   The materials are the ones the line headers' coloured tags carry (2026-10-21): a line's come from its name (TPU; PLA
   and/or PETG), and where a line sells two (the Elegoo line, "PLA / PETG") a colour's comes from its own name ("PETG
   Black", "PLA Grey"). Pure and DOM-free, so test/materials.test.mjs checks it without a browser; colors.js renders. */

/** The materials, in the order the chips and the tags show them. */
export const MATERIALS = ['PLA', 'PETG', 'ABS', 'TPU'];   // ABS since 2026-12-22 (Polymaker ABS Pro and ABS Max)

/** A line's materials from its name: a TPU line is TPU only, an ABS line ABS only; otherwise PLA and/or PETG, in MATERIALS order. */
export const lineMaterials = (line) => (/TPU/.test(line) ? ['TPU'] : /\bABS\b/.test(line) ? ['ABS'] : ['PLA', 'PETG'].filter((m) => line.includes(m)));

/** The material a colour's own words name (PLA, PETG, ABS or TPU as a whole word, so "PLATINUM" says nothing), or null. For
    a two-material line's colours, and for an "In this build" colour the catalogue does not know: a shared or uploaded
    palette can name anything, and "PETG Blue" should still answer the PETG chip (Terra 01a16a51). */
export const wordMaterial = (text, among = MATERIALS) => { const words = String(text || '').toUpperCase().split(/[\s/]+/); return among.find((m) => words.includes(m)) || null; };   // any case: "petg Blue" is PETG (Terra 01a16a51, round 2)

/** A colour's material: the line's one material, or where the line sells several, the one the colour's own name carries
    (`name`, then `label`); null when neither says. */
export function colorMaterial(line, color) {
  const ms = lineMaterials(line);
  if (ms.length <= 1) return ms[0] || null;
  return wordMaterial(`${color.name || ''} ${color.label || ''}`, ms);
}

/** The materials among these brand groups ({ line, colors }), in MATERIALS order: the chips a picker offers. */
export const materialsIn = (groups) => MATERIALS.filter((m) => groups.some((g) => g.colors.some((c) => colorMaterial(g.line, c) === m)));

/** The groups narrowed to one material; `'all'` (or nothing) returns them as given. A group whose colours are all of
    another material is dropped, so a brand header never stands over an empty row. */
export function filterByMaterial(groups, material) {
  if (!material || material === 'all') return groups;
  return groups.map((g) => ({ ...g, colors: g.colors.filter((c) => colorMaterial(g.line, c) === material) })).filter((g) => g.colors.length);
}

/** label -> material over a whole catalogue: the "In this build" row's colours carry a label and no line. */
export const labelMaterials = (db) => new Map(db.flatMap((b) => b.colors.map((c) => [c.label, colorMaterial(b.line, c)])));

/* ONE ROW PER BRAND (Joey, 2026-12-07: "one brand row and then maybe sub categories based on filament type"; "I think
   Polymaker would be a good brand to pin"). The filament list was one header per product line: fourteen for a case, seven
   of them Polymaker's, and it grows by a row with every line added. Here the lines fold into their brand, and inside a
   brand they are its filament TYPES: a line's own name with the brand's trademark word off ("Panchroma™ Silk PLA" is
   "Silk PLA", "PolyFlex™ TPU95" is "TPU95"), and a line that sells two materials (Elegoo "PLA / PETG") is split by each
   colour's own material. Pure and DOM-free: colors.js draws it, test/materials.test.mjs holds it. */

/** A line's type heading: its name without a trademarked family word. */
export const lineType = (line) => String(line).replace(/\S+™\s*/g, '').trim() || String(line);

/* types inside a brand: plain PLA, then the PLA finishes in the order the catalog's biggest brand lists them, then any
   other PLA, then PETG, then ABS, then TPU; equal ranks keep the catalog's order */
const TYPE_ORDER = ['PLA', 'Silk PLA', 'Translucent PLA', 'Galaxy PLA'];
const typeRank = (t) => { const i = TYPE_ORDER.indexOf(t); return i >= 0 ? i : /TPU/.test(t) ? 300 : /\bABS\b/.test(t) ? 250 : /PETG/.test(t) ? 200 : 100; };

/** The brand pinned first (Joey's one direct affiliation, and well regarded); every other brand follows alphabetically. */
export const PINNED_BRAND = 'Polymaker';

/**
 * Line groups ({ brand, line, url, colors }, as filterByMaterial returns them) folded into brand rows:
 * [{ brand, count, materials, types: [{ type, colors, materials, url }] }], the pinned brand first, the rest A to Z.
 * A type that two lines of one brand share (none today) is one heading with both lines' colours.
 */
export function brandRows(groups, pinned = PINNED_BRAND) {
  const byBrand = new Map();
  for (const g of groups) {
    if (!byBrand.has(g.brand)) byBrand.set(g.brand, new Map());
    const types = byBrand.get(g.brand);
    const ms = lineMaterials(g.line);
    // a two-material line is split by each colour's own material; a colour whose name says neither stays, under the line's own
    // name, never dropped (Sol 01a253d0; none today: the catalogue test holds every colour to a material)
    const parts = ms.length > 1 ? [...ms.map((m) => [m, g.colors.filter((c) => colorMaterial(g.line, c) === m), [m]]), [lineType(g.line), g.colors.filter((c) => !ms.includes(colorMaterial(g.line, c))), ms]] : [[lineType(g.line), g.colors, ms]];
    for (const [type, colors, mats] of parts) {
      if (!colors.length) continue;
      if (!types.has(type)) types.set(type, { type, colors: [], materials: mats, url: g.url });
      types.get(type).colors.push(...colors);
    }
  }
  const rows = [...byBrand].map(([brand, types]) => {
    const list = [...types.values()].map((t, i) => [t, i]).sort((a, b) => typeRank(a[0].type) - typeRank(b[0].type) || a[1] - b[1]).map(([t]) => t);
    return { brand, count: list.reduce((n, t) => n + t.colors.length, 0), materials: MATERIALS.filter((m) => list.some((t) => t.materials.includes(m))), types: list };
  }).filter((r) => r.count);
  return rows.sort((a, b) => (b.brand === pinned) - (a.brand === pinned) || a.brand.localeCompare(b.brand, 'en', { sensitivity: 'base' }));
}

/** A closed brand row's chips: up to `n` of its colours, spread across the whole range, not its first few. */
export function brandChips(row, n = 6) {
  const all = row.types.flatMap((t) => t.colors);
  if (all.length <= n) return all;
  return Array.from({ length: n }, (_, i) => all[Math.floor((i + 0.5) * all.length / n)]);
}
