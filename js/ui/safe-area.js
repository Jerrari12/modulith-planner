/* THE FREE RECTANGLE (T5 of the full pass, 2026-12-12; the reply's Q4): the bands of the stage canvas a workspace's open panels
   cover, MEASURED from the panels on screen. Each workspace used to give fixed numbers: Build reserved 352 px on the right for
   a unit card that was not open, so the camera's fit (main.js setSafeArea, fitProjected) framed the build into a rectangle
   left of the real free space. The camera fits into what this returns at every reset - a kit link's landing, Reset view, a
   new unit, a tab change.

   A panel counts when it is shown (not hidden, checkVisibility) and has a size. A side's band is the farthest edge of its
   panels into the canvas plus `gap`; `min` keeps a side from going below a floor. Phones keep their own sheet bands
   (js/ui/phone.js left/right/top/bottom): this is the desktop layout's. */
export function panelBands({ left = [], right = [], top = [], bottom = [] }, { gap = 8, min = {} } = {}) {
  const cv = typeof document !== 'undefined' ? document.getElementById('stage') : null;
  const c = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const shown = (e) => {
    if (!e || e.hidden) return null;
    if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return null;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  };
  const band = (els, edge) => {
    let b = 0;
    for (const e of els) { const r = shown(e); if (r) b = Math.max(b, edge(r) + gap); }
    return Math.max(0, Math.round(b));
  };
  const out = {
    left: band(left, (r) => r.right - c.left),
    right: band(right, (r) => c.right - r.left),
    top: band(top, (r) => r.bottom - c.top),
    bottom: band(bottom, (r) => c.bottom - r.top),
  };
  for (const k of ['left', 'right', 'top', 'bottom']) if (Number.isFinite(min[k])) out[k] = Math.max(out[k], min[k]);
  return out;
}
