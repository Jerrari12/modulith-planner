/* A FAKE PAGE for unit tests that build DOM with js/ui/dom.js el() (2026-12-08). The deploy's unit job installs no packages,
   so a test cannot import jsdom (run 48088509082 failed on exactly that). This is the least a builder needs: elements with
   classes, attributes, text and children, an inline style object, and querySelector(All) for compound selectors (tag, .class,
   #id), a descendant space and a comma list. Nothing renders; listeners are recorded and never fire.
   NOT MODELLED (the merge review, Sol 01a256dd): appendChild never detaches a node from its old parent, assigning textContent
   leaves the old children's parentNode set, and innerHTML is plain text, not parsed markup. A test that moves, removes or
   re-parents nodes, or that writes HTML, cannot rely on this page. */
class FakeText {
  constructor(text) { this.nodeType = 3; this.data = String(text); this.parentNode = null; }
  get textContent() { return this.data; }
}
class FakeElement {
  constructor(tag) {
    this.nodeType = 1; this.tagName = String(tag).toUpperCase(); this.childNodes = []; this.parentNode = null;
    this.attrs = new Map(); this.style = {}; this.listeners = [];
  }
  get className() { return this.attrs.get('class') || ''; }
  set className(v) { this.attrs.set('class', String(v)); }
  get classList() { const el = this; return { contains: (c) => el.className.split(/\s+/).includes(c) }; }
  get id() { return this.attrs.get('id') || ''; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return this.attrs.has(k); }
  addEventListener(type, fn) { this.listeners.push([type, fn]); }
  appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; }
  append(...cs) { for (const c of cs) this.appendChild(typeof c === 'string' ? new FakeText(c) : c); }
  get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v) { this.childNodes = [new FakeText(v)]; }
  set innerHTML(v) { this.textContent = v; }   // markup is not parsed; no builder under test relies on it
  descendants() { const out = []; const walk = (n) => { for (const c of n.children) { out.push(c); walk(c); } }; walk(this); return out; }
  querySelectorAll(sel) {
    const found = new Set();
    for (const part of sel.split(',').map((s) => s.trim()).filter(Boolean)) {
      const steps = part.split(/\s+/);
      for (const cand of this.descendants()) if (matchesChain(cand, steps, this)) found.add(cand);
    }
    return this.descendants().filter((n) => found.has(n));   // document order
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
function matchesCompound(el, s) {
  const m = s.match(/^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/);
  if (!m) throw new Error(`fake-dom: unsupported selector "${s}"`);
  if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
  for (const [, kind, name] of m[2].matchAll(/([.#])([\w-]+)/g)) {
    if (kind === '.' && !el.classList.contains(name)) return false;
    if (kind === '#' && el.id !== name) return false;
  }
  return true;
}
// the last step matches the element; each earlier step must match some ancestor below `root`, in order
function matchesChain(el, steps, root) {
  if (!matchesCompound(el, steps[steps.length - 1])) return false;
  let i = steps.length - 2, n = el.parentNode;
  while (i >= 0 && n && n !== root) { if (matchesCompound(n, steps[i])) i--; n = n.parentNode; }
  return i < 0;
}
export function installFakeDocument() {
  globalThis.document = {
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeText(text),
  };
  return globalThis.document;
}
