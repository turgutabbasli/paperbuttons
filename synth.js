// A pretend camera: draws paper, marker lines, light, shadow and a hand into RGBA frames.
// Used by the "no camera" demo and by the tests.
import { W, H, N } from './vision.js';
export function seeded(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const SKIN = [[255, 219, 190], [234, 190, 160], [198, 150, 118], [160, 110, 80], [110, 72, 52], [70, 46, 36]];
export const wobble = (r, pts, amp) => pts.map(([x, y]) => [x + (r() - 0.5) * amp, y + (r() - 0.5) * amp]);
export function circle(cx, cy, rad, r, gap = 0) { const p = [], a0 = r() * 6; for (let i = 0; i <= 26; i++) { const a = a0 + (i / 26) * (Math.PI * 2 - gap); p.push([cx + Math.cos(a) * rad * (1 + (r() - 0.5) * 0.08), cy + Math.sin(a) * rad * (1 + (r() - 0.5) * 0.08)]); } if (!gap) p.push(p[0]); return p; }
export function rect(x, y, w, h, r) { const c = wobble(r, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 4); return [...c, c[0]]; }
const dist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0; const p = x - a[0] - t * dx, q = y - a[1] - t * dy; return Math.sqrt(p * p + q * q); };
export function scene({ lines, seed = 1, pen = 1.5, tilt = 0, desk = [96, 70, 52], cast = [1, 1, 1], slope = 0.2, noise = 3, margin = 12, ink = [35, 35, 42] }) {
  const r = seeded(seed), base = new Float32Array(N * 3), light = new Float32Array(N), c = Math.cos(tilt), s = Math.sin(tilt), a = r() * 6;
  const turn = ([x, y]) => [W / 2 + (x - W / 2) * c - (y - H / 2) * s, H / 2 + (x - W / 2) * s + (y - H / 2) * c], cover = new Float32Array(N);
  for (const l of lines) { const p = l.map(turn); for (let k = 1; k < p.length; k++) { const [A, B] = [p[k - 1], p[k]], x0 = Math.max(0, Math.floor(Math.min(A[0], B[0]) - 4)), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0]) + 4)), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1]) - 4)), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1]) + 4)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = Math.max(0, Math.min(1, pen + 0.5 - dist(x, y, A, B))); if (v > cover[y * W + x]) cover[y * W + x] = v; } } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, u = (x - W / 2) * c + (y - H / 2) * s + W / 2, v = -(x - W / 2) * s + (y - H / 2) * c + H / 2, page = u > margin && u < W - margin && v > margin && v < H - margin, grain = page ? 0 : Math.sin(y * 0.9 + Math.sin(x * 0.05) * 3) * 7; light[i] = 1 - slope / 2 + (slope * (Math.cos(a) * (x / W - 0.5) + Math.sin(a) * (y / H - 0.5))); for (let k = 0; k < 3; k++) { const b = page ? 236 : desk[k] + grain; base[i * 3 + k] = (b * (1 - cover[i]) + ink[k] * cover[i]) * cast[k]; } }
  return { base, light, r, noise, cast, turn };
}
// hand: {x, y} is the fingertip, {dx, dy} points back towards the arm.
export function shoot(sc, hand, out = new Uint8ClampedArray(N * 4)) {
  let caps = null, gain = 1; if (hand) { const n = Math.hypot(hand.dx, hand.dy) || 1, dx = hand.dx / n, dy = hand.dy / n, z = hand.size || 1, P = (d, o = 0) => [hand.x + dx * d * z - dy * o * z, hand.y + dy * d * z + dx * o * z]; caps = [[P(6), P(52), 6 * z], [P(56, -7), P(74, -8), 17 * z], [P(56, 9), P(76, 8), 15 * z], [P(80), P(420), 15 * z], [P(48, 17), P(66, 18), 6 * z]]; gain = hand.gain || 1; }
  const near = (x, y) => { let m = 1e9; for (const [a, b, q] of caps) m = Math.min(m, dist(x, y, a, b) - q); return m; }, tone = hand && SKIN[hand.tone ?? 1], ox = hand?.shadow ?? 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let l = sc.light[i] * gain, m = 0, shade = 1; if (caps) { const d = near(x, y); m = Math.max(0, Math.min(1, 0.5 - d)); if (m < 1) { const sd = near(x - ox, y - ox * 0.8); shade = 1 - 0.42 * Math.max(0, Math.min(1, (3 - sd) / 6)); } l *= m ? 1 - 0.18 * Math.max(0, Math.min(1, (d + 5) / 5)) : 1; }
    for (let k = 0; k < 3; k++) { const b = sc.base[i * 3 + k] * shade, v = m ? b * (1 - m) + tone[k] * sc.cast[k] * 0.9 * m : b; out[i * 4 + k] = v * l + (sc.r() + sc.r() + sc.r() - 1.5) * 2 * sc.noise; } out[i * 4 + 3] = 255; }
  return out;
}
