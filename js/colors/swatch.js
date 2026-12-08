/* =========================================================================
   A FILAMENT SWATCH'S FINISH - silk's sheen, glitter's specks and their sparkle
   =========================================================================
   SILK (Joey, 2026-10-21: "give the silk material squares a gloss effect, like a sheen on half of it or something? To help
   differentiate it from regular material"): a swatch whose filament is a silk one wears `.silk`, drawn in app.css as a highlight
   over its upper-left half. The catalog's silk family decides first (finishOfLabel), as it does for the model: Prusament's PLA Blend
   is Prusa's silk and its labels do not say so ("Prusament PLA Blend Lime Green", 2026-11-23). The word stays the rule for a
   label the catalog lacks, on purpose: a saved palette can name such a filament (test/silk.test.mjs holds the rules together).

   GLITTER (Joey, 2026-11-01: "how to represent glitter filaments square swatches next rather than just a solid color"; of the
   candidates, "I like c from first sheet", fine specks with four-point glints; and "it might be cool if when scrolling down the
   list of swatches, if the glitter ones could sparkle"). The catalog's glitter family wears `.glitter`: two tiles in app.css on the
   swatch's ::before, so ::after stays free for the pick star and the owned tick. Each swatch looks through its own window on the
   tiles (--gx, --gy, from its label), so neighbours differ and a filament looks the same everywhere.

   THE SPARKLE. The small specks stay put; the lit layer (the glints and the brightest specks) jumps as the list scrolls. A step is a
   function of the scroll position alone, so stopping stops it and scrolling back brings the same glints back, as a real flake does
   with the view; nothing reads the time, and step 0 is the swatch at rest. A pointer's hover steps it too, in app.css, so a short
   list that cannot scroll still glistens. Nothing here touches the model, so the idle gate rests through it.
   ========================================================================= */
import { finishOfLabel } from '../filament-db.js';
import { GLITTER_TINTS } from '../glitter.js';
import { finishOf, customOf, flakeCss } from './custom-filament.js';   // a filament of the visitor's own carries its finish in its entry (2026-12-08)

const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** The class for the 12 px swatches, where silk's sheen does not read and a glint still does; '' for anything but glitter. */
/* EVERY FUNCTION HERE TAKES A NAME OR AN ENTRY ({ name | label, custom? }). A name alone is the catalog's finish, as before;
   an entry of the visitor's own answers from its `custom` block through the same finishOf the model reads, so the swatch
   and the model cannot disagree. Gold flakes wear the warm tile, as Galaxy Green's do. */
const nameOf = (f) => (f && typeof f === 'object' ? f.name || f.label || '' : f);
const fin = (f) => finishOf(f && typeof f === 'object' ? { name: nameOf(f), custom: f.custom } : f);
/* a filament of the visitor's own draws its specks in ITS flake color: `.glitter.tint`, where the tiles are a mask over
   `--flake` (swatchStyle sets it; app.css). The catalog's keep their two drawn tiles, white and Galaxy Green's warm. */
export const glitterClass = (f) => { const x = fin(f); return !x.glitter ? '' : x.flake ? '.glitter.tint' : GLITTER_TINTS[nameOf(f)] ? '.glitter.warm' : '.glitter'; };
/** The class a swatch of this filament wears: `.silk`, `.glitter`, `.glitter.warm` or ''. */
/* silk AND flakes: the specks, since both draw on the one ::before and a glint is what tells the two apart at this size.
   The word rule ("Silk" in a name the catalog lacks) stays for a plain entry, an old shared palette; an entry with its own
   block says what it is and its name is only a name. */
export const finishClass = (f) => {
  const x = fin(f), g = glitterClass(f);
  if (g) return g;
  const own = f && typeof f === 'object' && customOf({ name: nameOf(f), custom: f.custom });
  return x.silk || (!own && String(nameOf(f) || '').split(' ').includes('Silk')) ? '.silk' : '';
};
/** A swatch's inline style: its colour and, for glitter, its window on the tiles. */
export function swatchStyle(f, hex) {
  if (!fin(f).glitter) return `background:${hex}`;
  const h = hash(nameOf(f)), flake = flakeCss(fin(f).flake);   // flakeCss: a fixed word's color or a checked #rrggbb, never free text
  return `background:${hex};--gx:${h % 64}px;--gy:${(h >>> 8) % 64}px` + (flake ? `;--flake:${flake}` : '');
}

export const SPARKLE_STEP_PX = 14;   // about a third of a swatch's travel: a glint holds that long, then the next
/** Where the lit layer sits at a scroll step, in px. Step 0 is the swatch as it rests, so the top of a list is the swatch unmoved. */
export function litOffset(name, step) {
  if (!step) return [0, 0];
  const m = Math.imul(hash(name) ^ step, 2654435761) >>> 0;
  return [m % 64, (m >>> 8) % 64];
}

/**
 * The sparkle for every scrolling list inside `host` (a capture listener hears a descendant's scroll). One write a frame at most, on
 * the glitter swatches alone; none at all with reduced motion. `sync()` puts swatches a list has just rebuilt at the current step.
 */
export function sparkleOnScroll(host) {
  const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let list = null, queued = false, drawn = null;
  const stepOf = () => Math.floor(list.scrollTop / SPARKLE_STEP_PX);
  const write = (step) => {
    drawn = step;
    for (const el of list.querySelectorAll('.sw.glitter[aria-label]')) {
      const [x, y] = litOffset(el.getAttribute('aria-label'), step);
      el.style.setProperty('--sx', `${x}px`);
      el.style.setProperty('--sy', `${y}px`);
    }
  };
  host.addEventListener('scroll', (e) => {
    if ((calm && calm.matches) || !e.target.querySelector('.sw.glitter')) return;
    if (e.target !== list) { list = e.target; drawn = null; }
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (list.isConnected && stepOf() !== drawn) write(stepOf()); });
  }, { capture: true, passive: true });
  return { sync() { if (list && list.isConnected && !(calm && calm.matches)) write(stepOf()); } };
}
