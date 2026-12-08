/* MY FILAMENTS (2026-12-08; Joey, 2026-12-07: "could it be remembered in their browser"): the filaments the visitor added
   themselves, kept in this browser for every build's filament list. A build keeps its own copy of any filament it wears
   (the palette entry's `custom` block, js/colors/custom-filament.js), so this list is for REUSE: editing or deleting an
   item here never repaints a build.

   One localStorage key, `gen2-my-filaments` =
     { v: 1, rev, exportedRev, dismissedRev, items: [{ id, name, hex, material, sheen, flake?, t }], prev?, last? }
   - at most MY_MAX items, newest first; a name is one filament (case and outer spaces aside) and never a catalog label;
   - `rev` counts changes and `exportedRev` is the count at the last Download: while rev is ahead, the list has changes no
     file holds (needsBackup). A count, not a clock, so two changes in one millisecond cannot confuse it;
   - `prev` is the items from before the last edit, delete or upload and `last` says what that change was: ONE step back,
     stored, so Undo survives closing the list or the page. An add does not offer one (it is undone by deleting);
   - every change RE-READS storage first and applies itself to what is there now, by id, then writes once: two tabs each
     adding a filament keep both.

   Every storage access sits in a try (a private window throws on the read itself); a storage that fails reads as an empty
   list and a write that fails returns ok: false, so the caller can say so. Pure but for the storage it is handed. */
import { cleanCustom, isCatalogLabel } from '../colors/custom-filament.js';

export const MY_KEY = 'gen2-my-filaments';
export const MY_MAX = 50;
export const MY_NAME_MAX = 80;   // the cleaners' cap for any filament name (rules/schema.js)
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const ID_RE = /^[a-z0-9]{8,24}$/;
const plain = (v) => Object.prototype.toString.call(v) === '[object Object]';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const nameKey = (s) => String(s ?? '').trim().toLowerCase();
const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);

export function newId() {
  const a = new Uint8Array(10);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return Array.from(a, (b) => (b % 36).toString(36)).join('');
}

/** A filament's own fields, checked whole: { name, hex, material, sheen, flake? }, or null with nothing kept. The same
    block cleaner the palette uses, so a list item and the entry made from it cannot disagree. */
export function cleanFields(raw) {
  if (!plain(raw) || !own(raw, 'name') || typeof raw.name !== 'string' || !own(raw, 'hex') || typeof raw.hex !== 'string') return null;
  const name = raw.name.trim().replace(/\s+/g, ' ');
  if (!name || name.length > MY_NAME_MAX || isCatalogLabel(name) || !HEX6.test(raw.hex)) return null;
  const c = cleanCustom({ v: 1, material: own(raw, 'material') ? raw.material : undefined, sheen: own(raw, 'sheen') ? raw.sheen : undefined, flake: own(raw, 'flake') ? raw.flake : undefined });
  return { name, hex: raw.hex.toLowerCase(), material: c.material, sheen: c.sheen, ...(c.flake ? { flake: c.flake } : {}) };
}
const cleanItem = (raw) => {
  const f = cleanFields(raw);
  if (!f) return null;
  return { id: own(raw, 'id') && typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : newId(), ...f, t: own(raw, 't') && Number.isFinite(raw.t) ? raw.t : 0 };
};
/* a list of items made safe: each good, each id and each name once (the first wins), at most MY_MAX */
function cleanItems(list) {
  const out = [], ids = new Set(), names = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const it = cleanItem(raw);
    if (!it || ids.has(it.id) || names.has(nameKey(it.name))) continue;
    ids.add(it.id); names.add(nameKey(it.name)); out.push(it);
    if (out.length >= MY_MAX) break;
  }
  return out;
}
const LAST_KINDS = ['edit', 'delete', 'upload'];
export function cleanLibrary(raw) {
  const lib = { v: 1, rev: 0, exportedRev: 0, dismissedRev: 0, items: [] };
  if (!plain(raw) || raw.v !== 1) return lib;
  lib.items = cleanItems(raw.items);
  lib.rev = count(raw.rev);
  lib.exportedRev = Math.min(count(raw.exportedRev), lib.rev);
  lib.dismissedRev = Math.min(count(raw.dismissedRev), lib.rev);
  if (Array.isArray(raw.prev) && plain(raw.last) && LAST_KINDS.includes(raw.last.kind)) {
    lib.prev = cleanItems(raw.prev);
    lib.last = { kind: raw.last.kind, name: typeof raw.last.name === 'string' ? raw.last.name.slice(0, MY_NAME_MAX) : '', added: count(raw.last.added), replaced: count(raw.last.replaced) };
  }
  return lib;
}
export function readLibrary(storage) {
  try { return cleanLibrary(JSON.parse(storage.getItem(MY_KEY) || 'null')); } catch { return cleanLibrary(null); }
}
function write(storage, lib) {
  try { storage.setItem(MY_KEY, JSON.stringify(lib)); return true; } catch { return false; }
}

/* ONE CHANGE: read what is there now, let `fn(items)` return the new items (or { why } to refuse), write once. `last`
   set keeps the one step back; absent drops it (an add, a Download). Returns { ok, why?, lib }. */
function change(storage, fn, last = null) {
  const lib = readLibrary(storage);
  const next = fn(lib.items.map((it) => ({ ...it })));
  if (!Array.isArray(next)) return { ok: false, why: (next && next.why) || 'invalid', lib };
  const out = { v: 1, rev: lib.rev + 1, exportedRev: lib.exportedRev, dismissedRev: lib.dismissedRev, items: cleanItems(next) };
  if (last) { out.prev = lib.items; out.last = last; }
  return write(storage, out) ? { ok: true, lib: cleanLibrary(out) } : { ok: false, why: 'storage', lib };
}

/** Why these fields cannot be saved under this name, or null: 'invalid' (a bad name or color), 'catalog' (the built-in
    list has that name), 'name' (another of the visitor's filaments has it; `exceptId` is the item being edited). */
export function refusal(items, fields, exceptId = null) {
  if (plain(fields) && typeof fields.name === 'string' && isCatalogLabel(fields.name)) return 'catalog';
  const f = cleanFields(fields);
  if (!f) return 'invalid';
  if (items.some((it) => it.id !== exceptId && nameKey(it.name) === nameKey(f.name))) return 'name';
  return null;
}
/** Add a filament, newest first. Returns { ok, why?: 'invalid' | 'catalog' | 'name' | 'full' | 'storage', item?, lib }. */
export function addItem(storage, fields, now = Date.now()) {
  let item = null;
  const r = change(storage, (items) => {
    const why = refusal(items, fields);
    if (why) return { why };
    if (items.length >= MY_MAX) return { why: 'full' };
    item = { id: newId(), ...cleanFields(fields), t: now };
    return [item, ...items];
  });
  return r.ok ? { ...r, item } : r;
}
/** Change a filament in place (its id and its place stay). One step back is kept. */
export function updateItem(storage, id, fields, now = Date.now()) {
  let item = null;
  const r = change(storage, (items) => {
    const i = items.findIndex((it) => it.id === id);
    if (i < 0) return { why: 'gone' };
    const why = refusal(items, fields, id);
    if (why) return { why };
    item = { id, ...cleanFields(fields), t: now };
    items[i] = item;
    return items;
  }, { kind: 'edit', name: String((fields && fields.name) || '').trim() });
  return r.ok ? { ...r, item } : r;
}
/** Delete a filament. Builds that wear it are untouched (they hold their own copy). One step back is kept. */
export function removeItem(storage, id) {
  let name = '';
  const before = readLibrary(storage).items.find((it) => it.id === id);
  if (!before) return { ok: false, why: 'gone', lib: readLibrary(storage) };
  name = before.name;
  return change(storage, (items) => items.filter((it) => it.id !== id), { kind: 'delete', name });
}
/** A name not yet taken: the name itself when it is free, else its base with " (2)", " (3)" ...; cut to fit the cap.
    `copy` asks for a numbered name even when the name is free (a duplicate of "X (2)" is "X (3)", not "X (2) (2)"). */
export function freeName(name, taken, copy = false) {
  const has = (n) => taken.some((t) => nameKey(t) === nameKey(n)) || isCatalogLabel(n);
  const asked = String(name).trim();
  if (!copy && !has(asked)) return asked;
  const base = asked.replace(/( \(\d+\))+$/, '') || asked;
  for (let n = 2; n < 1000; n++) { const tail = ` (${n})`, cand = base.slice(0, MY_NAME_MAX - tail.length) + tail; if (!has(cand)) return cand; }
  return asked;
}
/** A copy of a filament under a free name, placed first. */
export function duplicateItem(storage, id, now = Date.now()) {
  let item = null;
  const r = change(storage, (items) => {
    const src = items.find((it) => it.id === id);
    if (!src) return { why: 'gone' };
    if (items.length >= MY_MAX) return { why: 'full' };
    item = { ...src, id: newId(), name: freeName(src.name, items.map((it) => it.name), true), t: now };
    return [item, ...items];
  });
  return r.ok ? { ...r, item } : r;
}
/** Put the list back as it was before its last edit, delete or upload. */
export function undoLast(storage) {
  const lib = readLibrary(storage);
  if (!lib.prev) return { ok: false, why: 'nothing', lib };
  const out = { v: 1, rev: lib.rev + 1, exportedRev: lib.exportedRev, dismissedRev: lib.dismissedRev, items: lib.prev };
  return write(storage, out) ? { ok: true, lib: cleanLibrary(out) } : { ok: false, why: 'storage', lib };
}

/* THE BACKUP REMINDER. A browser never tells a page whether a download was kept, so nothing here claims a backup exists:
   after Download the line goes away until the next change, and Dismiss hides it until the next change too. */
export const needsBackup = (lib) => lib.items.length > 0 && lib.rev > lib.exportedRev && lib.rev > lib.dismissedRev;
const stamp = (storage, field) => {
  const lib = readLibrary(storage);
  const out = { ...lib, [field]: lib.rev };
  return write(storage, out) ? { ok: true, lib: cleanLibrary(out) } : { ok: false, why: 'storage', lib };
};
export const markExported = (storage) => stamp(storage, 'exportedRev');
export const dismissReminder = (storage) => stamp(storage, 'dismissedRev');

/** The palette entry a list item makes: { name, hex, custom }, with no link (a filament of the visitor's own has none). */
export function toEntry(item) {
  return { name: item.name, hex: item.hex, custom: { v: 1, material: item.material, sheen: item.sheen, ...(item.flake ? { flake: item.flake } : {}) } };
}
/** The fields of a palette entry that carries a good block, for saving it to the list; null for any other entry. */
export function fromEntry(entry) {
  const c = entry && plain(entry) ? cleanCustom(entry.custom) : null;
  return c ? cleanFields({ name: entry.name, hex: String(entry.hex || '').slice(0, 7), material: c.material, sheen: c.sheen, flake: c.flake }) : null;
}
/** Does the list hold this entry, the same in every field? */
export function holds(lib, entry) {
  const f = fromEntry(entry);
  return !!f && lib.items.some((it) => nameKey(it.name) === nameKey(f.name) && it.hex === f.hex && it.material === f.material && it.sheen === f.sheen && (it.flake || '') === (f.flake || ''));
}
