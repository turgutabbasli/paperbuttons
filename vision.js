// Paper Buttons: finds drawn shapes on paper and the fingertip that touches them.
// Written from scratch. Works on plain RGBA arrays, so it runs in the browser and in Node.
export const W = 320, H = 240, N = W * H;
const luma = (d, i) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
const onEdge = (i, m = 0) => { const x = i % W, y = (i / W) | 0; return x <= m || y <= m || x >= W - 1 - m || y >= H - 1 - m; };

function sums(v) { const s = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += v[y * W + x]; s[(y + 1) * (W + 1) + x + 1] = s[y * (W + 1) + x + 1] + r; } } return s; }
function box(s, x, y, r) { const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(W, x + r + 1), d = Math.min(H, y + r + 1), w = W + 1; return [s[d * w + c] - s[b * w + c] - s[d * w + a] + s[b * w + a], (c - a) * (d - b)]; }
// Connected regions of pixels where on[i] is true.
function regions(on) {
  const id = new Int32Array(N).fill(-1), list = [], q = new Int32Array(N);
  for (let s = 0; s < N; s++) { if (!on[s] || id[s] >= 0) continue; let h = 0, t = 0, edge = false; const k = list.length; q[t++] = s; id[s] = k;
    while (h < t) { const i = q[h++], x = i % W; if (onEdge(i)) edge = true; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && on[j] && id[j] < 0) { id[j] = k; q[t++] = j; } }
    list.push({ k, area: t, edge, px: q.slice(0, t) }); }
  return { id, list };
}
// Pixels that cannot reach the edge of the picture without crossing the region.
function inside(id, k) { const out = new Uint8Array(N), q = []; for (let i = 0; i < N; i++) if (onEdge(i) && id[i] !== k) { out[i] = 1; q.push(i); } while (q.length) { const i = q.pop(), x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !out[j] && id[j] !== k) { out[j] = 1; q.push(j); } } return (i) => !out[i]; }

// Ink is darker than its own neighbourhood, so uneven light does not matter.
export function inkMask(rgba) { const g = new Float32Array(N); for (let i = 0; i < N; i++) g[i] = luma(rgba, i); const s = sums(g), ink = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [t, n] = box(s, x, y, 12); if (g[y * W + x] < (t / n) * 0.82) ink[y * W + x] = 1; } return { g, ink }; }

// Every closed outline on the paper becomes a button.
export function scan(rgba) {
  const { g, ink } = inkMask(rgba), white = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let near = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X]) near = 1; } white[y * W + x] = near ? 0 : 1; }
  const { id, list } = regions(white); let paper = null, best = 0;
  for (const r of list) { if (r.area < N * 0.08) continue; let m = 0; for (const i of r.px) m += g[i]; const v = r.area * (m / r.area) ** 2; if (v > best) { best = v; paper = r; } }
  if (!paper) return { buttons: [], map: new Int16Array(N).fill(-1), ink, rim: new Uint8Array(N) };
  const onPaper = inside(id, paper.k), rim = new Uint8Array(N); // a strip along the edge of the paper
  { const off = new Uint8Array(N); for (let i = 0; i < N; i++) off[i] = onPaper(i) ? 0 : 1; const so = sums(off); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (box(so, x, y, 5)[0] > 0) rim[y * W + x] = 1; }
  const found = [], taken = new Uint8Array(N);
  for (const r of list.filter((r) => r !== paper && !r.edge && r.area > N * 0.0022 && r.area < N * 0.3 && onPaper(r.px[0])).sort((a, b) => b.area - a.area)) {
    if (taken[r.px[0]]) continue; // a letter drawn inside another button
    const fill = inside(id, r.k), px = []; for (let i = 0; i < N; i++) if (fill(i)) { taken[i] = 1; px.push(i); }
    let x = 0, y = 0; for (const i of px) { x += i % W; y += (i / W) | 0; } found.push({ x: x / px.length, y: y / px.length, area: px.length, px });
  }
  // Reading order: rows from top to bottom, then left to right.
  const size = Math.sqrt(found.reduce((s, b) => s + b.area, 0) / (found.length || 1)), rows = []; for (const b of found.sort((a, b) => a.y - b.y)) { const r = rows.find((r) => Math.abs(r.y - b.y) < size * 0.6); r ? r.list.push(b) : rows.push({ y: b.y, list: [b] }); }
  const buttons = rows.flatMap((r) => r.list.sort((a, b) => a.x - b.x)), map = new Int16Array(N).fill(-1);
  buttons.forEach((b, k) => { for (const i of b.px) for (const j of [i, i - 1, i + 1, i - W, i + W, i - 2, i + 2]) if (j >= 0 && j < N && map[j] < 0) map[j] = k; });
  return { buttons, map, ink, rim };
}

export class Tracker {
  constructor(rgba, page, { hold = 3 } = {}) { this.ref = Uint8ClampedArray.from(rgba); this.page = page; this.hold = hold; this.count = page.buttons.map(() => 0); this.miss = page.buttons.map(() => 0); this.down = new Set(); this.last = []; this.lost = 0; }
  // The camera changes its exposure when a hand comes in. Undo that first.
  gains(cur) { const r = this.ref, out = []; for (let c = 0; c < 3; c++) { const v = []; for (let i = 17; i < N; i += 41) if (r[i * 4 + c] > 50) v.push(cur[i * 4 + c] / r[i * 4 + c]); v.sort((a, b) => a - b); out.push(v[Math.floor(v.length * 0.6)] || 1); } return out; }
  cover(cur) {
    const [gr, gg, gb] = this.gains(cur), r = this.ref, { ink } = this.page, hit = new Uint8Array(N), known = new Uint8Array(N);
    for (let i = 0; i < N; i++) { if (ink[i]) continue; known[i] = 1; const k = i * 4, a = r[k], b = r[k + 1], c = r[k + 2], A = cur[k] / gr, B = cur[k + 1] / gg, C = cur[k + 2] / gb, s = a + b + c + 1, S = A + B + C + 1, light = S / s;
      // A shadow is darker but keeps its colour. Skin changes the colour too.
      const tint = Math.abs(A / S - a / s) + Math.abs(C / S - c / s); if (light < 0.38 || (tint > 0.045 && light < 0.98)) hit[i] = 1; }
    const sh = sums(hit), sk = sums(known), out = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [h] = box(sh, x, y, 2), [k] = box(sk, x, y, 2); if (k ? h / k > 0.5 : box(sh, x, y, 4)[0] / Math.max(1, box(sk, x, y, 4)[0]) > 0.5) out[y * W + x] = 1; }
    return out;
  }
  // A hand always comes in over the edge of the paper. Its tip is the point farthest from there.
  // A wooden desk can look like skin, so the edge of the picture alone is not enough.
  tips(mask) {
    const tips = []; for (const r of regions(mask).list) { if (r.area < N * 0.006) continue; let ex = 0, ey = 0, n = 0; const enter = (test) => { ex = ey = n = 0; for (const i of r.px) if (test(i)) { ex += i % W; ey += (i / W) | 0; n++; } return n >= 4; }; // On a pale desk the edge of the paper is lost too. Then take the part nearest to the edge of the picture.
      const side = (i) => { const x = i % W, y = (i / W) | 0; return Math.min(x, y, W - 1 - x, H - 1 - y); };
      if (!enter((i) => onEdge(i, 3)) && !enter((i) => this.page.rim[i])) { let m = 1e9; for (const i of r.px) m = Math.min(m, side(i)); if (m > 40 || !enter((i) => side(i) <= m + 3)) continue; } ex /= n; ey /= n;
      let far = 0; const d = new Float32Array(r.px.length); r.px.forEach((i, j) => { d[j] = Math.hypot((i % W) - ex, ((i / W) | 0) - ey); if (d[j] > far) far = d[j]; });
      let x = 0, y = 0, m = 0; r.px.forEach((i, j) => { if (d[j] > far - 7) { x += i % W; y += (i / W) | 0; m++; } }); tips.push({ x: x / m, y: y / m, reach: far }); }
    return tips.sort((a, b) => b.reach - a.reach).slice(0, 2);
  }
  // Have the drawn lines moved away from where they were?
  moved(cur, mask) { const { ink } = inkMask(cur); let all = 0, gone = 0; for (let i = 0; i < N; i++) if (this.page.ink[i] && this.page.map[i] >= 0 && !mask[i]) { all++; if (!ink[i] && !ink[i - 1] && !ink[i + 1] && !ink[i - W] && !ink[i + W]) gone++; } this.lost = all > 40 && gone / all > 0.45 ? this.lost + 1 : 0; return this.lost >= 8; }
  step(cur) {
    const mask = this.cover(cur), tips = this.tips(mask), on = new Set(), pressed = [];
    for (const t of tips) { const p = this.last.reduce((a, b) => (!a || Math.hypot(b.x - t.x, b.y - t.y) < Math.hypot(a.x - t.x, a.y - t.y) ? b : a), null); t.speed = p ? Math.hypot(p.x - t.x, p.y - t.y) : 99; const k = this.page.map[Math.round(t.y) * W + Math.round(t.x)]; t.button = k; if (k >= 0 && (t.speed < 5 || this.down.has(k))) on.add(k); }
    this.last = tips;
    this.count.forEach((_, k) => { if (on.has(k)) { this.miss[k] = 0; if (++this.count[k] >= this.hold && !this.down.has(k)) { this.down.add(k); pressed.push(k); } } else { this.count[k] = 0; if (this.down.has(k) && ++this.miss[k] >= 3) this.down.delete(k); } });
    return { tips, pressed, down: this.down, mask, moved: this.moved(cur, mask) };
  }
}
