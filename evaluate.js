// Measures the vision code on pretend camera pictures. Run: node evaluate.js
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { writeFileSync } from 'node:fs'; import { availableParallelism } from 'node:os';
import { W, H, N, scan, Tracker } from './vision.js'; import { seeded, circle, rect, scene, shoot, SKIN } from './synth.js';
const SCENES = +process.argv[2] || 120;
function layout(r) { // 3 to 8 shapes on a grid, or a row of piano keys that share lines
  const lines = [], at = []; if (r() < 0.25) { const n = 5 + Math.floor(r() * 4), w = 250 / n, y = 60 + r() * 30, h = 80 + r() * 30; lines.push(rect(35, y, 250, h, () => 0.5)); for (let k = 0; k < n; k++) { if (k) lines.push([[35 + k * w, y - 1], [35 + k * w + (r() - 0.5) * 4, y + h + 1]]); at.push([35 + (k + 0.5) * w, y + h * 0.6]); } return { lines, at, kind: 'keys' }; }
  const cells = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) cells.push([62 + i * 65, 78 + j * 84]); cells.sort(() => r() - 0.5); const n = 3 + Math.floor(r() * 6);
  for (const [x, y] of cells.slice(0, n)) { const s = 17 + r() * 10; lines.push(r() < 0.5 ? circle(x, y, s, r) : rect(x - s, y - s, 2 * s, 2 * s, r)); if (r() < 0.5) lines.push([[x - 5, y + 7], [x, y - 7], [x + 5, y + 7], [x - 3, y + 2], [x + 3, y + 2]]); at.push([x, y]); }
  return { lines, at, kind: 'shapes' };
}
function run(id) {
  const r = seeded(id + 1), L = layout(r), warm = r(), sc = scene({ lines: L.lines, seed: id + 5, pen: 1.1 + r(), tilt: (r() - 0.5) * 0.25, cast: [1, 0.93 + 0.05 * (1 - warm), 0.72 + 0.28 * (1 - warm)], slope: r() * 0.55, noise: 2 + r() * 4, margin: 4 + r() * 12, desk: [[96, 70, 52], [40, 40, 44], [170, 150, 130], [205, 205, 205]][id % 4] });
  const first = shoot(sc), page = scan(first), want = L.at.map(sc.turn), hit = want.map(([x, y]) => page.map[Math.round(y) * W + Math.round(x)]);
  const found = page.buttons.length === want.length && new Set(hit).size === want.length && !hit.includes(-1), out = { found, tone: id % 6, right: 0, wrong: 0, tries: 0, bRight: 0, bWrong: 0 }; if (!found) return out;
  for (let t = 0; t < 3; t++) { const goal = Math.floor(r() * want.length), [gx, gy] = want[goal], tr = new Tracker(first, page), side = r(), dx = (side - 0.5) * 1.6, dy = 1, got = new Set(), naive = new Set() /* simple method: a button counts as pressed when 30% of it changes */, tx = gx + (r() - 0.5) * 8, ty = gy + (r() - 0.5) * 8; const size = 0.8 + r() * 0.5, gain = 0.85 + r() * 0.3, shadow = r() * 12;
    for (let f = 0; f < 26; f++) { const go = f < 10 ? 1 - f / 10 : f < 18 ? 0 : (f - 17) / 8, e = go * go * 190, h = { x: tx + dx * e * 0.6 + (r() - 0.5), y: ty + dy * e + (r() - 0.5), dx, dy, tone: id % 6, size, gain, shadow }, fr = shoot(sc, h), res = tr.step(fr); res.pressed.forEach((k) => got.add(k));
      page.buttons.forEach((b, k) => { let c = 0; for (const i of b.px) { const q = i * 4; if (Math.abs(fr[q] - first[q]) + Math.abs(fr[q + 1] - first[q + 1]) + Math.abs(fr[q + 2] - first[q + 2]) > 90) c++; } if (c / b.area > 0.3) naive.add(k); }); }
    out.tries++; out.right += got.size === 1 && got.has(hit[goal]); out.wrong += [...got].some((k) => k !== hit[goal]); out.bRight += naive.size === 1 && naive.has(hit[goal]); out.bWrong += [...naive].some((k) => k !== hit[goal]); }
  return out;
}
if (!isMainThread) parentPort.on('message', (id) => parentPort.postMessage(run(id)));
else { const all = []; let next = 0; const ws = Array.from({ length: Math.max(1, Math.min(11, availableParallelism() - 4)) }, () => new Worker(new URL(import.meta.url)));
  ws.forEach((w) => { const go = () => next < SCENES && w.postMessage(next++); w.on('message', (m) => { all.push(m); if (all.length === SCENES) { ws.forEach((x) => x.terminate()); const S = (k, l = all) => l.reduce((s, x) => s + x[k], 0), p = (a, b) => +(a / b).toFixed(3), T = S('tries');
    const R = { scenes: SCENES, pagesReadRight: p(S('found'), SCENES), presses: T, onlyRightButton: p(S('right'), T), wrongButton: p(S('wrong'), T), simpleMethod: { onlyRightButton: p(S('bRight'), T), wrongButton: p(S('bWrong'), T) }, bySkinTone: SKIN.map((_, k) => { const l = all.filter((x) => x.tone === k); return p(S('right', l), S('tries', l)); }) }; console.log(JSON.stringify(R)); writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(R, null, 1)); } else go(); }); go(); }); }
