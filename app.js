import { W, H, N, scan, Tracker } from './vision.js';
import { seeded, circle, rect, scene, shoot } from './synth.js';
import { pack, unpack, sheet } from './board.js';
const $ = (s) => document.querySelector(s), view = $('#view'), ctx = view.getContext('2d'), Z = view.width / W;
const small = Object.assign(document.createElement('canvas'), { width: W, height: H }), sx = small.getContext('2d', { willReadFrequently: true });
let source = 'demo', mode = 'sound', page = null, tracker = null, note = '', still = 0, prev = null, res = null, video = null, turned = false, waiting = false;

// ---------- the pretend page ----------
const r0 = seeded(4), START = () => [rect(30, 30, 58, 66, r0), circle(134, 62, 30, r0), rect(182, 34, 50, 58, r0), circle(266, 64, 27, r0), rect(40, 126, 112, 52, r0), circle(222, 152, 33, r0)];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const linked = location.hash.startsWith('#b=') ? unpack(location.hash.slice(3)) : null, saved = linked || unpack(store.get('board') || ''); if (saved) mode = saved.mode;
let lines = saved?.lines || START(), pretend = null, hand = null, pointer = null, drawing = false, stroke = null, auto = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const newScene = () => { pretend = scene({ lines, seed: 5, pen: 1.7, slope: 0.18, noise: 2.5, margin: 9 }); };
function moveHand() {
  let goal = null; if (pointer) goal = pointer; else if (!calm && !drawing && page?.buttons.length) { const n = page.buttons.length, k = Math.floor(auto / 46) % (n + 1), f = auto % 46; auto++; if (k < n) { const b = page.buttons[k]; goal = f > 40 ? { x: b.x + 16, y: b.y + 34 } : b; } }
  if (!goal) { if (hand) { hand.y += 16; hand.x += 6; if (hand.y > H + 30) hand = null; } return; }
  if (!hand) hand = { x: 200, y: H + 20, dx: 0.45, dy: 1, tone: 2, size: 1, shadow: 7 };
  const e = pointer ? 0.55 : 0.24; hand.x += (goal.x - hand.x) * e; hand.y += (goal.y - hand.y) * e;
}
// ---------- reading a page ----------
function read(data, keep) {
  const p = scan(data); if (!p.buttons.length) { page = tracker = null; note = source === 'demo' ? 'Draw a closed shape, for example a circle.' : 'No closed shapes found. Use a thick marker, close every shape and get the whole page in view.'; panel(); return false; }
  const same = page && keep && page.buttons.length === p.buttons.length; page = p; tracker = new Tracker(data, p); note = ''; if (!same) panel(); return true;
}
function grab() {
  if (source === 'demo') { moveHand(); return shoot(pretend, hand); }
  if (!video?.videoWidth) return null; const k = Math.min(video.videoWidth / 4, video.videoHeight / 3), w = k * 4, h = k * 3; sx.save(); if (turned) { sx.translate(W, H); sx.rotate(Math.PI); } sx.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, W, H); sx.restore();
  return sx.getImageData(0, 0, W, H).data;
}
function quiet(d) { let s = 0, n = 0; if (prev) for (let i = 0; i < N * 4; i += 52) { s += Math.abs(d[i + 1] - prev[i + 1]); n++; } prev = d; return n && s / n < 7; }
function loop() {
  const d = grab();
  if (d) {
    if (source === 'demo') sx.putImageData(new ImageData(d instanceof Uint8ClampedArray ? d : new Uint8ClampedArray(d), W, H), 0, 0);
    const calmNow = quiet(d); still = calmNow ? still + 1 : 0;
    if (waiting && still > 14) { if (read(d, true)) waiting = false; else still = 0; }
    res = tracker && !waiting && !stroke ? tracker.step(d) : null;
    if (res) { for (const k of res.pressed) press(k); if (res.moved && source === 'camera') { waiting = true; still = 0; note = 'The page moved. Take your hand away and I will read it again.'; } }
    draw();
  }
  if (mode === 'game') game();
  $('#note').textContent !== note && ($('#note').textContent = note);
  document.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('on', !!res?.down.has(+e.dataset.k)));
  source === 'camera' && video?.requestVideoFrameCallback ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
}
function draw() {
  ctx.imageSmoothingQuality = 'high';
  if (source === 'camera') { ctx.save(); const k = Math.min(video.videoWidth / 4, video.videoHeight / 3); if (turned) { ctx.translate(view.width, view.height); ctx.rotate(Math.PI); } ctx.drawImage(video, (video.videoWidth - k * 4) / 2, (video.videoHeight - k * 3) / 2, k * 4, k * 3, 0, 0, view.width, view.height); ctx.restore(); } else ctx.drawImage(small, 0, 0, view.width, view.height);
  if (page && !waiting) page.buttons.forEach((b, k) => {
    const on = res?.down.has(k); if (!b.path) { const inB = new Set(b.px); b.path = new Path2D(); for (const i of b.px) { const x = i % W, y = (i / W) | 0; let e = x; if (inB.has(i - 1)) continue; while (inB.has(y * W + e + 1)) e++; b.path.rect(x * Z, y * Z, (e - x + 1) * Z, Z + 0.5); } }
    ctx.fillStyle = on ? 'rgba(229,52,43,.72)' : 'rgba(255,213,46,.34)'; ctx.fill(b.path); ctx.font = "700 44px 'Familjen Grotesk',sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = on ? '#fff' : '#191919'; ctx.fillText(name(k), b.x * Z, b.y * Z);
  });
  for (const t of res?.tips || []) { ctx.beginPath(); ctx.arc(t.x * Z, t.y * Z, 17, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = '#1d4ed8'; ctx.stroke(); }
  if (stroke) { ctx.beginPath(); stroke.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * Z, y * Z)); ctx.lineWidth = 10; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#23232a'; ctx.stroke(); }
}
// ---------- what the buttons do ----------
const NOTES = ['C', 'D', 'E', 'G', 'A'], HZ = [261.63, 293.66, 329.63, 392, 440], words = saved?.words || ['Yes', 'No', 'Water', 'Help me', 'Thank you', 'More', 'Stop', 'I like it'];
let voices = {}, recorder = null; try { if (!linked) voices = JSON.parse(store.get('voices')) || {}; } catch { /* start without voices */ }
const keep = () => store.set('board', pack({ lines, words, mode })), keepVoices = () => { if (!store.set('voices', JSON.stringify(voices))) note = 'This browser is out of space, so the voice will be gone when you close the page.'; };
const player = new Audio();
const name = (k) => (mode === 'sound' ? NOTES[k % 5] : mode === 'talk' ? String(k + 1) : k === 0 ? '←' : k === page.buttons.length - 1 ? '→' : '');
let audio = null; const wake = () => { audio ||= new AudioContext(); audio.resume(); };
function pluck(k) { if (audio?.state !== 'running') return; const f = HZ[k % 5] * 2 ** Math.floor(k / 5), t = audio.currentTime; [[1, 0.3], [2, 0.12], [3.01, 0.05]].forEach(([m, v]) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1 / m); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.2); }); }
function press(k) { window.dispatchEvent(new CustomEvent('paperpress', { detail: k })); if (mode === 'sound') pluck(k); if (mode === 'talk' && audio && !recorder && voices[k]) { speechSynthesis.cancel(); player.src = voices[k]; player.play().catch(() => {}); } else if (mode === 'talk' && audio && !recorder && words[k]) { player.pause(); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(words[k]); u.lang = 'en-US'; speechSynthesis.speak(u); } }
let G = null; const fresh = () => ({ x: 160, drops: [], t: 0, score: 0, left: 3, best: G?.best || 0 });
function game() {
  const c = $('#game'); if (!c || !page) return; G ||= fresh(); const g = c.getContext('2d'), last = page.buttons.length - 1, dir = (res?.down.has(last) ? 1 : 0) - (res?.down.has(0) ? 1 : 0); if (last < 1) return;
  if (G.left > 0) { G.x = Math.max(34, Math.min(286, G.x + dir * 6)); if (G.t++ % 95 === 20) G.drops.push({ x: 30 + Math.random() * 260, y: -10 }); for (const d of G.drops) d.y += 1.7 + G.score * 0.04; G.drops = G.drops.filter((d) => { if (d.y > 262 && d.y < 278 && Math.abs(d.x - G.x) < 38) { G.score++; return false; } if (d.y > 300) { G.left--; return false; } return true; }); G.best = Math.max(G.best, G.score); } else if (++G.over > 160) G = fresh(); else G.over ||= 1;
  g.clearRect(0, 0, 320, 300); g.fillStyle = '#e5342b'; for (const d of G.drops) { g.beginPath(); g.arc(d.x, d.y, 10, 0, 7); g.fill(); } g.fillStyle = '#191919'; g.beginPath(); g.moveTo(G.x - 34, 264); g.lineTo(G.x + 34, 264); g.lineTo(G.x + 24, 290); g.lineTo(G.x - 24, 290); g.fill(); g.font = "700 20px 'Familjen Grotesk',sans-serif"; g.fillText(`Caught ${G.score}`, 12, 26); g.textAlign = 'right'; g.fillText(`Lives ${G.left}`, 308, 26); g.textAlign = 'left'; if (!G.left) { g.textAlign = 'center'; g.font = "700 30px 'Familjen Grotesk',sans-serif"; g.fillText(`You caught ${G.score}`, 160, 140); g.textAlign = 'left'; }
}
// ---------- controls ----------
function panel() {
  const n = page?.buttons.length || 0; document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.m === mode)); const P = $('#panel');
  if (!n) { P.innerHTML = '<p>Your buttons will show up here once a page has been read.</p>'; return; }
  const found = `${n} ${n === 1 ? 'button' : 'buttons'} found.`;
  if (mode === 'sound') P.innerHTML = `<p>${found} Each one plays a note, and the notes always fit together.</p><div class="keys">${page.buttons.map((_, k) => `<div class="key" data-k="${k}">${NOTES[k % 5]}<small>${k + 1}</small></div>`).join('')}</div>`;
  if (mode === 'talk') { P.innerHTML = `<p>Type what each button should say, or record a voice you know. Draw a picture in the shape so anyone can tell what it means.</p>${page.buttons.map((_, k) => `<div class="word" data-k="${k}"><span>${k + 1}</span><input maxlength="60" aria-label="Words for button ${k + 1}"><button data-v="${k}" aria-label="${voices[k] ? 'Remove the voice from' : 'Record a voice for'} button ${k + 1}">${voices[k] ? 'Remove voice' : 'Record'}</button></div>`).join('')}`; P.querySelectorAll('input').forEach((i, k) => { i.value = words[k] || ''; i.oninput = () => { words[k] = i.value; keep(); }; }); P.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { wake(); voice(+b.dataset.v, b); })); }
  if (mode === 'game') P.innerHTML = n < 2 ? '<p>The game needs two buttons. Draw one more.</p>' : '<p>Hold the first button to go left and the last one to go right. Catch the red balls.</p><canvas id="game" width="320" height="300"></canvas>';
}
function tools() {
  $('#tools').innerHTML = source === 'demo' ? `<button class="main" id="cam">Use my camera</button><button id="pen" aria-pressed="${drawing}">${drawing ? 'Done drawing' : 'Draw on this page'}</button><button id="clear">Empty page</button><button id="share">Copy link to this board</button><button id="print">Print it</button>` : '<button class="main" id="read">Read my page</button><button id="turn">Turn picture</button><button id="demo">Back to the pretend page</button>';
  const on = (id, f) => $(id) && ($(id).onclick = () => { wake(); f(); });
  on('#cam', camera); on('#pen', () => { drawing = !drawing; pointer = hand = null; note = drawing ? 'Draw closed shapes with your mouse or finger.' : ''; tools(); redraw(); }); on('#clear', () => { lines = []; keep(); drawing = true; hand = pointer = null; tools(); redraw(); });
  on('#share', share); on('#print', print);
  on('#read', () => { waiting = true; still = 0; note = 'Hold still. Reading the page…'; }); on('#turn', () => { turned = !turned; page = tracker = null; note = 'Choose “Read my page” when the page is in view.'; panel(); }); on('#demo', () => { video?.srcObject?.getTracks().forEach((t) => t.stop()); video = null; source = 'demo'; waiting = false; tools(); redraw(); });
}
// Records up to five seconds for one button. The sound is kept in this browser only.
async function voice(k, b) {
  if (recorder) { recorder.stop(); return; } if (voices[k]) { delete voices[k]; keepVoices(); panel(); return; }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = []; recorder = new MediaRecorder(s, { audioBitsPerSecond: 32000 }); b.textContent = 'Stop'; b.classList.add('rec'); speechSynthesis.cancel(); player.pause();
    const limit = setTimeout(() => recorder?.stop(), 5000); recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => { clearTimeout(limit); s.getTracks().forEach((t) => t.stop()); const f = new FileReader(), type = recorder.mimeType; f.onload = () => { voices[k] = f.result; recorder = null; keepVoices(); panel(); }; f.readAsDataURL(new Blob(parts, { type })); }; recorder.start();
  } catch (e) { recorder = null; note = e.name === 'NotAllowedError' ? 'The browser blocked the microphone. Allow it for this page and try again.' : 'No microphone could be opened.'; }
}
async function share() {
  const url = `${location.origin}${location.pathname}#b=${pack({ lines, words, mode })}`;
  try { await navigator.clipboard.writeText(url); note = 'Link copied. It carries the shapes and the words, but not recorded voices.'; } catch { history.replaceState(null, '', url); note = 'The link is in the address bar now. Copy it from there.'; }
  setTimeout(() => { if (/link is|Link copied/.test(note)) note = ''; }, 6000);
}
function print() {
  if (!page) { note = 'Draw a closed shape first.'; return; }
  const labels = page.buttons.map((b, k) => { let a = W, z = 0; for (const i of b.px) if (((i / W) | 0) === Math.round(b.y)) { a = Math.min(a, i % W); z = Math.max(z, i % W); } return { x: b.x, y: b.y, width: z - a, word: mode === 'talk' ? words[k] || '' : mode === 'sound' ? NOTES[k % 5] : k === 0 ? 'Left' : k === page.buttons.length - 1 ? 'Right' : '' }; });
  $('#sheet').innerHTML = sheet(lines, labels); window.print();
}
function redraw() { newScene(); hand = null; read(shoot(pretend), false); if (drawing && !page) note = 'Draw closed shapes with your mouse or finger.'; }
async function camera() {
  try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } }); video = Object.assign(document.createElement('video'), { srcObject: s, muted: true, playsInline: true }); await video.play(); source = 'camera'; page = tracker = null; drawing = false; note = 'Get the whole page in view, take your hands away and choose “Read my page”.'; tools(); panel(); }
  catch (e) { note = e.name === 'NotAllowedError' ? 'The browser blocked the camera. Allow it for this page and try again.' : 'No camera could be opened. You can still use the pretend page.'; }
}
const at = (e) => { const b = view.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
view.onpointerdown = (e) => { wake(); if (source !== 'demo') return; view.setPointerCapture(e.pointerId); const p = at(e); if (drawing) stroke = [[p.x, p.y]]; else pointer = p; };
view.onpointermove = (e) => { if (source !== 'demo') return; const p = at(e); if (stroke) { const l = stroke.at(-1); if (Math.hypot(p.x - l[0], p.y - l[1]) > 2) stroke.push([p.x, p.y]); } else if (!drawing) pointer = p; };
view.onpointerup = () => { if (!stroke) return; const s = stroke; stroke = null; if (s.length > 4) { const a = s[0], b = s.at(-1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 22) s.push(a); lines.push(s); redraw(); keep(); } };
view.onpointerleave = () => { pointer = null; };
$('#tabs').onclick = (e) => { const m = e.target.dataset.m; if (m) { wake(); if (recorder) recorder.stop(); mode = m; G = null; panel(); keep(); } };
fetch('results.json').then((r) => r.json()).then((r) => { const p = (v) => `${Math.round(v * 100)}%`; $('#numbers').innerHTML = `<div class="nums"><div><b>${Math.round(r.onlyRightButton * r.presses)} of ${r.presses}</b>pretend presses hit the right button and nothing else</div><div><b>${p(r.simpleMethod.onlyRightButton)}</b>with the simple method: press whatever changes</div><div><b>${p(r.pagesReadRight)}</b>of ${r.scenes} pretend pages read correctly</div></div><p>These pages and hands were drawn by a program, with six skin tones, warm and cold light, shadows and four kinds of desk. Real rooms are harder.</p>`; }).catch(() => {});
tools(); redraw(); panel(); loop();

addEventListener('hashchange', () => { if (location.hash.startsWith('#b=')) location.reload(); });
