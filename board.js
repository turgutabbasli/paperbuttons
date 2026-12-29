// A board is the drawn shapes plus the words. It can be packed into a link, saved, or printed.
export const MAX_WORDS = 24, MAX_LINES = 40, MAX_POINTS = 160;
// Drops points that a straight line would pass through anyway (Ramer-Douglas-Peucker).
export function simplify(p, eps = 0.8) {
  if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = l ? Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > far) { far = d; at = i; } }
  return far <= eps ? [a, b] : [...simplify(p.slice(0, at + 1), eps).slice(0, -1), ...simplify(p.slice(at), eps)];
}
export function pack({ lines, words, mode }) {
  const data = { m: mode, w: words.slice(0, MAX_WORDS), l: lines.slice(0, MAX_LINES).map((l) => simplify(l).slice(0, MAX_POINTS).flatMap(([x, y]) => [Math.round(x), Math.round(y)])) };
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Links can come from anyone, so everything is checked. Returns null if the link is broken.
export function unpack(text) {
  try {
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (!Array.isArray(d.w) || !Array.isArray(d.l)) return null; const fit = (v, max) => Math.max(0, Math.min(max, +v || 0));
    const lines = d.l.slice(0, MAX_LINES).filter(Array.isArray).map((l) => { const p = []; for (let i = 0; i + 1 < l.length && p.length < MAX_POINTS; i += 2) p.push([fit(l[i], 320), fit(l[i + 1], 240)]); return p; }).filter((p) => p.length > 1);
    return { lines, words: d.w.slice(0, MAX_WORDS).map((w) => String(w).slice(0, 60)), mode: ['sound', 'talk', 'game'].includes(d.m) ? d.m : 'sound' };
  } catch { return null; }
}
const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// A page to print: thick outlines, with each word inside its shape.
export function sheet(lines, labels) {
  const paths = lines.map((l) => `<path d="M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}"/>`).join('');
  const text = labels.map(({ x, y, width, word }) => { const size = Math.min(10, (width * 0.72) / Math.max(1, word.length * 0.56)); return `<text x="${x.toFixed(1)}" y="${(y + size * 0.35).toFixed(1)}" font-size="${size.toFixed(1)}">${safe(word)}</text>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="1280" height="960"><rect width="320" height="240" fill="#fff"/><g fill="none" stroke="#111" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${paths}</g><g font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#111">${text}</g></svg>`;
}
