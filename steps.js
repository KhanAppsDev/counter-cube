// Shared by the Shuffle and Draft pages. A page says which pile every card is in after each step,
// and where those piles sit. This file moves the cards between them and runs the buttons.
const $ = i => document.getElementById(i), cv = $('cv'), g = cv.getContext('2d');
const FILL = { W: '#f8f3c8', U: '#aedcf5', B: '#b7aeb4', R: '#f5a991', G: '#9fd3a8', M: '#efdc86', C: '#d5d8dc', L: '#e0c5a3' };
export const CO = ['W', 'U', 'B', 'R', 'G'], view = { W: 0, H: 0, colors: {} };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
let seed = 1;
export const setSeed = n => { seed = n; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const mixUp = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* A state is {arr, piles}: arr says how the table is laid out, piles is {key: [card, card, ...]} from bottom to top. */
export const copy = s => ({ arr: s.arr, piles: Object.fromEntries(Object.entries(s.piles).map(([k, v]) => [k, [...v]])) });
export function maker(first, N) { // collects steps, each with the moves it is made of
  const m = { steps: [], s: first, step(title, body, check, tip) { m.steps.push({ title, body, check, tip, ph: [] }); }, go(n, dur, how = 'move') { m.steps[m.steps.length - 1].ph.push(phase(m.s, n, dur, how, N)); m.s = n; } };
  return m;
}
export function fit(n, [x, y, w, h], cardW) { // best grid for n packs in this area
  let best;
  for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min(w / c / 1.28, h / r / 1.85, cardW); if (!best || s > best.s) best = { c, r, s }; }
  const { c, r, s } = best;
  return i => [x + (i % c + .5) * w / c, y + (Math.floor(i / c) + .5) * h / r + s * .1, s];
}
/* Works out when each card moves, so any moment can be drawn directly. */
export function phase(a, b, dur, how, N) {
  const A = Array(N), B = Array(N), rank = Array(N).fill(0);
  for (const [s, o] of [[a, A], [b, B]]) for (const [k, v] of Object.entries(s.piles)) v.forEach((c, i) => { o[c] = [k, i]; });
  if (how === 'deal') { let r = 0; const each = {}; for (const k of Object.keys(b.piles)) b.piles[k].forEach((c, i) => { rank[c] = i * 24 + (each[k] ??= r++ % 24); }); }
  else if (how !== 'pass') { const mv = [...Array(N).keys()].filter(c => A[c][0] !== B[c][0]).sort((x, y) => A[y][1] - A[x][1]); mv.forEach((c, i) => { rank[c] = i / Math.max(1, mv.length - 1) * 359; }); }
  const side = Array.from({ length: N }, () => rnd() < .5 ? -1 : 1), wob = Array.from({ length: N }, () => rnd());
  return { a, b, A, B, rank, side, wob, dur, how };
}

export function text(s, x, y, size, weight, color, align = 'center') { g.font = `${weight} ${size}px "Open Sans","Segoe UI",system-ui,sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); }
export function slot(x, y, w) { g.beginPath(); g.roundRect(x - w / 2, y - w * .7, w, w * 1.395, w * .06); g.strokeStyle = view.colors.line; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
export const fade = a => { g.globalAlpha = a; };

let page, steps, kinds, si = 0, cur, pi = 0, pt = 0, running = false, all = false, wait = 0, last = 0, players = 4;
function at(state, [k, i], c, ph) {
  const { W, H } = view, [x, y, w, th, fan = 0] = page.place(state.arr, k);
  if (k === 'heap') { const r = Math.sqrt(ph.wob[c]) * Math.min(W, H) * .36, a = c * 2.39996; return [x + Math.cos(a) * r * Math.min(1.5, W / H), y + Math.sin(a) * r, w * .62, (ph.wob[(c * 7) % ph.wob.length] - .5) * 3]; }
  return [x + (i - 7) * fan * w, y - i * th * w, w, fan && (i - 7) * fan * .3];
}
function draw() {
  const { W, H } = view, N = kinds.length;
  if (!W || !cur) return;
  const ph = cur.ph[pi], t = clamp(pt / ph.dur), list = [], count = {};
  g.clearRect(0, 0, W, H);
  const span = ph.how === 'deal' ? .1 : ph.how === 'pass' ? 1 : .38;
  for (let c = 0; c < N; c++) {
    const [ka, ia] = ph.A[c], [kb, ib] = ph.B[c], moves = ka !== kb;
    let u = moves ? clamp((t - ph.rank[c] / 359 * (1 - span)) / span) : ease(t);
    const e = moves ? ease(u) : u, p = at(ph.a, [ka, ia], c, ph), q = at(ph.b, [kb, ib], c, ph);
    let x = mix(p[0], q[0], e), y = mix(p[1], q[1], e), w = mix(p[2], q[2], e), r = mix(p[3], q[3], e), z = mix(ia, ib, e) + (ka[0] === 'S' ? +ka.slice(1) * 200 : 0);
    if (ph.how === 'shuffle' && ia !== ib) { x += Math.sin(Math.PI * t) * ph.side[c] * w * .56; r = Math.sin(Math.PI * t) * ph.side[c] * .07; }
    if (ph.how === 'gather') { const d = 1 + (1 - ease(t)) * .5; x = W / 2 + (x - W / 2) * d; y = H / 2 + (y - H / 2) * d; }
    if (moves && u > 0 && u < 1) { y -= Math.sin(Math.PI * u) * w * .5; z += 1e5; }
    const k = e > .85 ? kb : ka; count[k] = (count[k] || 0) + 1;
    list.push([z, x, y, w, r, c, page.down?.(e > .5 ? kb : ka)]);
  }
  list.sort((a, b) => a[0] - b[0]);
  const info = { ph, t, count };
  page.under?.(info); g.globalAlpha = 1;
  g.lineWidth = .8; g.strokeStyle = '#0005';
  for (const [, x, y, w, r, c, down] of list) {
    const h = w * 1.395;
    g.save(); g.translate(x, y); if (r) g.rotate(r);
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w * .06); g.fillStyle = down ? '#0a5c18' : FILL[kinds[c]]; g.fill(); g.stroke();
    if (down) { if (w > 14) { g.strokeStyle = '#ffffff80'; g.strokeRect(-w * .36, -h * .4, w * .72, h * .8); g.strokeStyle = '#0005'; } } else if (w > 26) { g.fillStyle = '#ffffff70'; g.fillRect(-w * .4, -h * .37, w * .8, h * .38); }
    g.restore();
  }
  page.over?.(info); g.globalAlpha = 1;
}
/* ---------- stepping through ---------- */
const still = matchMedia('(prefers-reduced-motion:reduce)');
function show(i, play = true) {
  si = clamp(i, 0, steps.length - 1); cur = steps[si]; pi = 0; pt = 0; wait = 0;
  $('num').textContent = `Step ${si + 1} of ${steps.length}`; $('title').textContent = cur.title; $('body').textContent = cur.body;
  $('check').textContent = cur.check || ''; $('check').hidden = !cur.check; $('tip').textContent = cur.tip || ''; $('tip').hidden = !cur.tip; $('text').scrollTop = 0;
  $('back').disabled = si === 0; $('next').textContent = si === steps.length - 1 ? 'Restart' : 'Next';
  [...$('dots').querySelectorAll('button')].forEach((b, j) => j === si ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  if (still.matches || !play) { pi = cur.ph.length - 1; pt = cur.ph[pi].dur; running = false; draw(); } else start();
}
function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function tick(now) {
  if (!running) return;
  let dt = Math.min(.1, (now - last) / 1000); last = now;
  if (wait > 0) { wait -= dt; if (wait <= 0) return si < steps.length - 1 ? (show(si + 1), requestAnimationFrame(tick)) : setAll(false); return requestAnimationFrame(tick); }
  pt += dt;
  while (pt >= cur.ph[pi].dur) { if (pi < cur.ph.length - 1) { pt -= cur.ph[pi].dur; pi++; } else { pt = cur.ph[pi].dur; if (all) wait = 2.5; else running = false; break; } }
  draw(); if (running) requestAnimationFrame(tick);
}
function setAll(on) { all = on; $('all').textContent = on ? 'Pause' : 'Play all'; if (!on) { wait = 0; running = false; draw(); } }
function choose(p) {
  players = p; try { localStorage.setItem('players', p); } catch {}
  steps = page.build(p); kinds = steps.kinds; $('dots').replaceChildren(...steps.map((s, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Step ${i + 1}: ${s.title}`); b.onclick = () => { setAll(false); show(i); }; li.append(b); return li; }));
}
$('next').onclick = () => { setAll(false); show(si === steps.length - 1 ? 0 : si + 1); };
$('back').onclick = () => { setAll(false); show(si - 1); };
$('all').onclick = () => { if (all) return setAll(false); setAll(true); if (si === steps.length - 1) show(0); else if (pi === cur.ph.length - 1 && pt >= cur.ph[pi].dur) show(si + 1); start(); };
addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') $('next').click(); if (e.key === 'ArrowLeft' && si) $('back').click(); });
function theme() { const s = document.createElement('i'); document.body.append(s); for (const n of ['ink', 'mute', 'line']) { s.style.color = `var(--${n})`; view.colors[n] = getComputedStyle(s).color; } s.remove(); }
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { theme(); draw(); });
export function run(p) {
  page = p;
  try { const s = +localStorage.getItem('players'); if ([2, 4, 6, 8].includes(s)) players = s; } catch {}
  document.querySelectorAll('[name=p]').forEach(r => { r.checked = +r.value === players; r.onchange = () => { const i = si, n = steps.length; choose(+r.value); setAll(false); show(i === n - 1 ? steps.length - 1 : Math.min(i, steps.length - 1)); }; });
  theme(); choose(players); show(0);
  new ResizeObserver(() => { const r = $('stage').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); view.W = r.width; view.H = r.height; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); g.setTransform(d, 0, 0, d, 0, 0); draw(); }).observe($('stage'));
  window.guide = { get steps() { return steps; }, show, choose(p) { choose(p); document.querySelector(`[name=p][value="${p}"]`).checked = true; }, at(i, f, t) { show(i, false); pi = f; pt = cur.ph[f].dur * t; draw(); } };
}
