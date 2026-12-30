// The guitar body on the home screen. Swipe across its strings, or tap, and `done` runs.
const W = 412, H = 280, GAP = 26, X0 = W / 2 - GAP * 2.5, THICK = [4.4, 3.8, 3.2, 2.6, 1.9, 1.5];
const still = matchMedia('(prefers-reduced-motion: reduce)');

const grain = Array.from({ length: 58 }, (_, i) => {
  const x = i * 7.2 + Math.sin(i * 12.9) * 2.4, b = Math.sin(i * 4.1) * 3;
  return `<path d="M${x.toFixed(1)},0Q${(x + b).toFixed(1)},${H / 2} ${x.toFixed(1)},${H}" stroke="#2a1206" stroke-opacity="${(0.1 + 0.12 * Math.abs(Math.sin(i * 7.7))).toFixed(2)}" stroke-width="${i % 3 ? 0.7 : 1.3}"/>`;
}).join('');
const ring = (r, w, c, dash = '') => `<circle cx="${W / 2}" cy="${H / 2}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"${dash && ` stroke-dasharray="${dash}"`}/>`;

export const guitarSvg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
<defs>
<radialGradient id="burst" gradientUnits="userSpaceOnUse" cx="206" cy="140" r="250" gradientTransform="translate(206 140) scale(1 .68) translate(-206 -140)"><stop offset=".3" stop-color="#d18a3a"/><stop offset=".56" stop-color="#a4531c"/><stop offset=".8" stop-color="#43190b"/><stop offset="1" stop-color="#101211"/></radialGradient>
<radialGradient id="hole" cx=".5" cy=".36" r=".64"><stop offset=".5" stop-color="#0b0705"/><stop offset="1" stop-color="#25120a"/></radialGradient>
<linearGradient id="bronze"><stop offset="0" stop-color="#8d5a2b"/><stop offset=".4" stop-color="#f1cd96"/><stop offset="1" stop-color="#6d421d"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#burst)"/>${grain}
${ring(112, 1.2, '#1c0c05')}${ring(107, 6, '#1c0c05')}${ring(107, 4, '#e8d3aa', '2.6 3')}${ring(102, 1.2, '#e8d3aa')}${ring(98, 1.2, '#1c0c05')}
<circle cx="${W / 2}" cy="${H / 2}" r="92" fill="url(#hole)"/><path d="M118,162A92,92 0 0 0 294,162" stroke="#e0a45c" stroke-opacity=".35" stroke-width="1.5"/>
<g class="shadows" stroke="#000" stroke-opacity=".3">${THICK.map((w) => `<path stroke-width="${w}"/>`).join('')}</g>
<g class="strings">${THICK.map((w, i) => `<path stroke-width="${w}" stroke="${i < 4 ? '#c08d54' : '#dfe2e0'}"/>`).join('')}</g>
<g class="wound" stroke="#5d3817" stroke-opacity=".75" stroke-dasharray=".8 1.4">${THICK.slice(0, 4).map((w) => `<path stroke-width="${w}"/>`).join('')}</g>
</svg>`;

export function strings(el, done) {
  const svg = el.querySelector('svg'), rows = ['.shadows', '.strings', '.wound'].map((s) => [...svg.querySelectorAll(`${s} path`)]);
  const hit = THICK.map(() => -1e9);
  let running = false, x = null, plucked = new Set();
  const draw = (t) => {
    let alive = false;
    THICK.forEach((_, i) => {
      const age = (t - hit[i]) / 1000, swing = age < 1.4 ? 13 * Math.exp(-age * 4) * Math.cos(age * (70 + i * 12)) : 0;
      if (swing) alive = true;
      const at = X0 + i * GAP, d = (dx) => `M${at + dx},-2Q${(at + dx + swing).toFixed(2)},${H / 2} ${at + dx},${H + 2}`;
      rows[0][i].setAttribute('d', d(5)); rows[1][i].setAttribute('d', d(0)); rows[2][i]?.setAttribute('d', d(0));
    });
    running = alive && el.isConnected;
    if (running) requestAnimationFrame(draw);
  };
  const pluck = (i, wait = 0) => setTimeout(() => {
    navigator.vibrate?.(7);
    if (still.matches) return;
    hit[i] = performance.now();
    if (!running) { running = true; requestAnimationFrame(draw); }
  }, wait);
  const where = (e) => { const r = svg.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); return (e.clientX - r.left - r.width / 2) / k + W / 2; };
  const strum = () => { THICK.forEach((_, i) => pluck(i, i * 28)); done(); };
  el.onpointerdown = (e) => { x = where(e); plucked = new Set(); el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (x === null) return;
    const now = where(e);
    THICK.forEach((_, i) => { const s = X0 + i * GAP; if ((x - s) * (now - s) <= 0 && x !== now) { pluck(i); plucked.add(i); } });
    x = now;
  };
  el.onpointerup = () => { if (x === null) return; x = null; if (plucked.size >= 3) done(); else if (!plucked.size) strum(); };
  el.onpointercancel = () => { x = null; };
  el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); strum(); } };
  draw(performance.now());
}
