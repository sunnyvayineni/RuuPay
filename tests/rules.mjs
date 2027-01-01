// Rules that every page must follow. Runs inside the page and returns what breaks them:
// fingers need 44 pixels, text needs a contrast of 4.5:1 (large text and the borders of fields 3:1),
// every field has a label and a name, and headings are in order.
export function brokenRules() {
  const out = [];
  const vis = (e) => {
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0;
  };
  const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 34);
  for (const e of document.querySelectorAll('a,button,input:not([type=file]),[role=tab],label:has(input)')) {
    if (!vis(e) || e.closest('.sr-only') || e.type === 'checkbox') continue;
    const r = e.getBoundingClientRect();
    const inline = e.tagName !== 'INPUT' && getComputedStyle(e).display === 'inline';
    const pad = parseFloat(getComputedStyle(e, '::after').height) || 0;
    if (
      matchMedia('(pointer: coarse)').matches &&
      Math.max(r.height, pad) < 43.5 &&
      !(inline && e.parentElement.textContent.trim().length > e.textContent.trim().length + 3)
    )
      out.push(['small ' + Math.round(r.width) + 'x' + Math.round(Math.max(r.height, pad)), name(e)]);
  }
  for (const e of document.querySelectorAll('input:not([type=file])')) {
    if (!e.labels?.length && !e.getAttribute('aria-label')) out.push(['input without label', name(e)]);
    if (!e.name) out.push(['input without name', e.labels?.[0]?.textContent.trim() || '?']);
  }
  const C = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => {
    C.clearRect(0, 0, 1, 1);
    C.fillStyle = c;
    C.fillRect(0, 0, 1, 1);
    const d = C.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const bg = (e) => {
    const l = [];
    for (let n = e; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) {
        l.push(c);
        if (c[3] >= 0.99) break;
      }
    }
    return l.reverse().reduce((a, c) => over(c, a), [255, 255, 255, 1]);
  };
  const lum = (c) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const cr = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode,
      e = t.parentElement;
    if (!t.textContent.trim() || !vis(e) || e.closest('.sr-only,script,style,[disabled],[data-sonner-toaster],video') || e.closest('[aria-label="Camera"]'))
      continue;
    const s = getComputedStyle(e),
      B = bg(e),
      r = cr(over(rgba(s.color), B), B),
      size = parseFloat(s.fontSize),
      big = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700);
    if (r < (big ? 3 : 4.5)) out.push(['contrast ' + r.toFixed(2), t.textContent.trim().slice(0, 30)]);
    if (size < 11) out.push(['text ' + size + 'px', t.textContent.trim().slice(0, 30)]);
  }
  for (const e of document.querySelectorAll('input,textarea')) {
    if (!vis(e) || e.type === 'checkbox') continue;
    const B = bg(e);
    const p = cr(over(rgba(getComputedStyle(e, '::placeholder').color), B), B);
    if (e.placeholder && p < (parseFloat(getComputedStyle(e).fontSize) >= 24 ? 3 : 4.5)) out.push(['placeholder ' + p.toFixed(2), e.placeholder]);
    const s = getComputedStyle(e);
    if (parseFloat(s.borderTopWidth)) {
      const q = cr(over(rgba(s.borderTopColor), B), B);
      if (q < 3) out.push(['field border ' + q.toFixed(2), name(e)]);
    }
  }
  let last = 0;
  for (const h of document.querySelectorAll('h1,h2,h3,h4')) {
    const n = +h.tagName[1];
    if (n > last + 1) out.push(['heading jump', h.textContent]);
    last = n;
  }
  if (document.querySelectorAll('h1').length !== 1) out.push(['h1 count ' + document.querySelectorAll('h1').length, location.pathname]);
  if (document.documentElement.scrollWidth > innerWidth) out.push(['too wide', location.pathname]);
  return out;
}
