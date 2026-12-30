import * as c from './core.js';
import { guitarSvg, strings } from './guitar.js';

const REPO = 'therealadamm/GuitarHub';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);
const icon = (d) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  plus: icon('<path d="M12 5v14M5 12h14"/>'), back: icon('<path d="M15 5l-7 7 7 7"/>'), more: icon('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'),
  play: icon('<path d="M12 5v14M6 13l6 6 6-6"/>'), stop: icon('<path d="M8 5v14M16 5v14"/>'), edit: icon('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  page: icon('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'), bin: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
};

// ---- What is saved. Everything stays on the phone. ----
const KEY = 'guitarhub';
let S = { songs: [], size: 18, swaps: true };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { localStorage.setItem(`${KEY}-damaged`, localStorage.getItem(KEY)); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Couldn't save. The phone's storage may be full."); } };
S.songs.forEach((s) => { s.conf ??= 3; });
const songById = (id) => S.songs.find((s) => s.id === id);

// ---- The phone ----
const plugin = (n) => window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins[n];
const awake = (on) => plugin('Song')?.awake({ on });

// ---- Moving between screens ----
let query = '', draft = null, stack = [{ to: home }];
const show = () => { stopScroll(); $('#sheet').close(); awake(false); const v = stack.at(-1); v.to(v.id); scrollTo(0, v.y ?? 0); };
const go = (to, id) => { stack.at(-1).y = scrollY; stack.push({ to, id }); show(); };
const back = () => {
  if ($('#sheet').open) return $('#sheet').close();
  if (stack.length === 1) return plugin('App')?.minimizeApp();
  stack.pop(); show();
};
const on = (el, map) => { for (const [k, fn] of Object.entries(map)) for (const x of el.querySelectorAll(`[data-${k}]`)) x.addEventListener('click', () => fn(x.dataset[k], x)); };
const bar = (right = '') => `<div class="bar"><button data-back aria-label="Back">${I.back}</button>${right}</div>`;
function sheet(html, map, cls = '') {
  const d = $('#sheet');
  d.className = cls;
  d.innerHTML = html;
  on(d, map);
  if (!d.open) d.showModal();
}
$('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget && e.offsetY < 0) e.currentTarget.close(); });
let toastTimer;
function toast(text, label, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${label ? `<button>${esc(label)}</button>` : ''}`;
  if (label) $('button', t).onclick = () => { t.classList.remove('on'); fn(); };
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), label ? 7000 : 3500);
}

// ---- Covers, found through Apple's free song search and kept on the phone ----
// shortcut: covers sit in localStorage, room for roughly 250 songs. Move them to files if it ever fills up.
const coverKey = (id) => `${KEY}-cover-${id}`;
const hue = (x) => [...x].reduce((n, l) => (n * 31 + l.charCodeAt(0)) % 360, 7);
function coverHtml(s) {
  const own = localStorage.getItem(coverKey(s.id));
  if (own) return `<img class="cover" src="${esc(own)}" alt="">`;
  const h = hue(s.title + s.artist);
  return `<svg class="cover" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" fill="hsl(${h} 32% 30%)"/><circle cx="28" cy="28" r="18" fill="none" stroke="hsl(${h} 45% 72%)" stroke-width="2.4" stroke-dasharray="1.6 1.6"/><circle cx="28" cy="28" r="14" fill="hsl(${h} 35% 10%)"/><path d="M20.5 0v56M23.5 0v56M26.5 0v56M29.5 0v56M32.5 0v56M35.5 0v56" stroke="hsl(${h} 40% 78%)" stroke-width=".7"/></svg>`;
}
async function findCover(s) {
  const web = plugin('CapacitorHttp');
  if (!web || !s.artist || s.noCover || localStorage.getItem(coverKey(s.id))) return;
  try {
    const r = await web.get({ url: `https://itunes.apple.com/search?media=music&entity=song&limit=25&term=${encodeURIComponent(`${s.title} ${s.artist}`)}` });
    const url = c.coverIn((typeof r.data === 'string' ? JSON.parse(r.data) : r.data).results, s.title, s.artist);
    if (!url) { s.noCover = true; return save(); }
    const pic = await web.get({ url, responseType: 'blob' });
    if (pic.status !== 200 || !songById(s.id)) return;
    localStorage.setItem(coverKey(s.id), `data:image/jpeg;base64,${pic.data.replace(/\s/g, '')}`);
    for (const el of document.querySelectorAll(`[data-cover="${s.id}"]`)) el.innerHTML = coverHtml(s);
  } catch { /* offline or full: the drawn cover stays, and it tries again next time */ }
}
async function ownCover(file, done) {
  try {
    const b = await createImageBitmap(file), n = Math.min(b.width, b.height), v = document.createElement('canvas');
    v.width = v.height = 200;
    v.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 200, 200);
    done(v.toDataURL('image/jpeg', 0.85));
  } catch { toast("Couldn't open that picture"); }
}

// ---- How confident I am with a song ----
const LEVELS = ['', 'Just started', 'Shaky', 'Getting there', 'Confident', 'Very confident'];
const meter = (n) => `<span class="meter l${n}" role="img" aria-label="Confidence ${n} of 5, ${LEVELS[n]}">${[1, 2, 3, 4, 5].map((i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span>`;
const levels = (n) => `<div class="levels l${n}"><div role="group" aria-label="How confident are you?">${[1, 2, 3, 4, 5].map((i) => `<button data-conf="${i}" class="${i <= n ? 'on' : ''}" aria-pressed="${i === n}" aria-label="${i}, ${LEVELS[i]}">${i}</button>`).join('')}</div><p>${LEVELS[n]}</p></div>`;
function askLevel(box, get, set) {
  box.innerHTML = levels(get());
  on(box, { conf: (n) => { set(Number(n)); askLevel(box, get, set); } });
}

// ---- A − value + control ----
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
function stepper(box, label, get, set, [min, max], text = String, hint = () => '') {
  const draw = () => {
    const n = get(), h = hint(n);
    box.innerHTML = `<span>${label}${h ? `<small>${h}</small>` : ''}</span><div><button class="quiet" data-step="-1" aria-label="${label} down" ${n <= min ? 'disabled' : ''}>−</button><output>${text(n)}</output><button class="quiet" data-step="1" aria-label="${label} up" ${n >= max ? 'disabled' : ''}>+</button></div>`;
    on(box, { step: (d) => { set(get() + Number(d)); draw(); $(`[data-step="${d}"]`, box).focus(); } });
  };
  draw();
}
const MOVES = [-11, 11];

// ---- Home ----
const shown = (s) => c.chordsIn(s.text).map((x) => c.move(x, s.by ?? 0));
const names = (s) => [...new Set(shown(s).map((x) => c.shape(x, S.swaps)?.name ?? x))];
let release = null;

function home() {
  const n = S.songs.length;
  $('#app').innerHTML = `<div class="home">
    <div class="guitar" role="button" tabindex="0" aria-label="Strum to pick a song">${guitarSvg}</div>
    <header class="top"><h1>${n ? 'My songs' : 'Add your first song'}</h1><p>${n ? 'Strum the guitar if you can\'t decide' : 'In Chrome, open a chord page, tap Share and choose GuitarHub. Or tap Add song and paste the link.'}</p></header>
    ${release ? `<a class="update" href="${esc(release)}" target="_blank" rel="noopener"><span>New version ready</span><b>Get it</b></a>` : ''}
    ${n > 8 ? '<input class="search" type="search" placeholder="Search" aria-label="Search songs" enterkeyhint="search">' : ''}
    <ul class="songs"></ul>
  </div><button class="add glass" data-add>${I.plus}Add song</button>`;
  drawList();
  strings($('.guitar'), () => offer());
  on($('#app'), { add: () => go(add) });
  const q = $('.search');
  if (q) { q.value = query; q.oninput = () => { query = q.value; drawList(); }; } else query = '';
}
function offer(last) {
  const s = c.pick(S.songs, last);
  if (!s) return toast('Add a song first');
  sheet(`<div class="pick">${coverHtml(s)}<h2>${esc(s.title)}</h2><p>${esc(s.artist)}</p>${meter(s.conf)}</div><button class="main wide" data-open>Play this one</button>${S.songs.length > 1 ? '<button class="quiet wide" data-again>Another</button>' : ''}`,
    { open: () => go(song, s.id), again: () => offer(s.id) });
}
function drawList() {
  const q = query.trim().toLowerCase();
  const list = S.songs.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(q)).sort((a, b) => b.conf - a.conf || a.title.localeCompare(b.title));
  $('.songs').innerHTML = list.map((s) => `<li><button data-open="${s.id}"><span class="pic" data-cover="${s.id}">${coverHtml(s)}</span><span class="what"><strong>${esc(s.title)}</strong><small>${esc(s.artist)}</small><small class="chords">${s.text ? esc(names(s).join('  ')) : 'Link only'}</small></span>${meter(s.conf)}</button></li>`).join('')
    || (q ? '<li class="none">No song matches that</li>' : '');
  on($('.songs'), { open: (id) => go(song, Number(id)) });
}

// ---- Chord drawings ----
function drawing(frets, label) {
  const f = [...frets].map((x) => (x === 'x' ? null : parseInt(x, 36))), used = f.filter(Boolean);
  const base = Math.max(...used, 0) > 4 ? Math.min(...used) : 1, x = (i) => 16 + i * 10, y = (n) => 18 + n * 13;
  let s = `<svg viewBox="0 0 82 90" role="img" aria-label="${esc(label)}: ${[...frets].map((v) => (v === 'x' ? 'mute' : parseInt(v, 36) || 'open')).join(', ')}">`;
  for (let n = 0; n <= 5; n += 1) s += `<path d="M16,${y(n)}H66" stroke="#8b938a" stroke-opacity="${n || base > 1 ? 0.5 : 1}" stroke-width="${n || base > 1 ? 1 : 3}"/>`;
  for (let i = 0; i < 6; i += 1) s += `<path d="M${x(i)},18V83" stroke="#8b938a" stroke-opacity=".7"/>`;
  if (base > 1) s += `<text x="9" y="${y(0) + 10}" text-anchor="middle" font-size="10" fill="#a9b0a8">${base}</text>`;
  const low = Math.min(...used), first = f.indexOf(low), last = f.lastIndexOf(low);
  if (!f.includes(0) && last - first > 2) s += `<path d="M${x(first)},${y(low - base) + 6.5}H${x(last)}" stroke="#eceFEA" stroke-width="8" stroke-linecap="round"/>`;
  f.forEach((v, i) => {
    if (v) s += `<circle cx="${x(i)}" cy="${y(v - base) + 6.5}" r="4.4" fill="#eceFEA"/>`;
    else s += v === 0 ? `<circle cx="${x(i)}" cy="9" r="2.8" fill="none" stroke="#a9b0a8"/>` : `<path d="M${x(i) - 2.6},6.4l5.2,5.2m0,-5.2l-5.2,5.2" stroke="#8b938a"/>`;
  });
  return `${s}</svg>`;
}
function shapeHtml(chord) {
  const s = c.shape(chord, S.swaps);
  return `<div class="shape">${s ? drawing(s.frets, s.name) : '<svg viewBox="0 0 82 90" aria-hidden="true"></svg>'}${esc(s?.name ?? chord)}<small>${!s ? 'no shape yet' : s.name !== chord ? `for ${esc(chord)}` : s.barre ? 'barre' : ''}</small></div>`;
}

// ---- The words with chords over them ----
function sheetHtml(text, by) {
  const label = (x) => {
    if (!x) return '<i></i>';
    if (!c.isChord(x)) return `<i>${esc(x)}</i>`;
    const m = c.move(x, by), bare = m.replace(/[()*]/g, ''), s = c.shape(bare, S.swaps);
    return `<b data-chord="${esc(bare)}">${esc(S.swaps && c.SWAP[bare] ? s.name : m)}</b>`;
  };
  return c.parse(text).map((b) => {
    if (b.type === 'gap') return '<div class="gap"></div>';
    if (b.type === 'section') return `<h2>${esc(b.text)}</h2>`;
    if (b.type === 'tab') return `<pre>${esc(b.text)}</pre>`;
    const all = b.words.flat(), kind = !all.some(([x]) => x) ? ' plain' : !all.some(([, t]) => t) ? ' bare' : '';
    return `<div class="row${kind}">${b.words.map((w) => `<span class="word">${w.map(([x, t]) => `<span>${label(x)}${esc(t)}</span>`).join('')}</span>`).join('')}</div>`;
  }).join('');
}

// ---- Playing a song ----
function song(id) {
  const s = songById(id);
  if (!s) return back();
  s.played = Date.now(); save(); awake(true);
  $('#app').innerHTML = `<article class="song">${bar(`<button data-more aria-label="More">${I.more}</button>`)}<header class="head"><span class="pic" data-cover="${s.id}">${coverHtml(s)}</span><div><h1>${esc(s.title)}</h1><p></p></div></header><section class="rate"></section>${s.text ? '<div class="step move"></div>' : ''}<div class="body"></div></article>${s.text ? '<div class="dock glass"></div>' : ''}`;
  on($('.bar'), { back, more: () => more(s) });
  askLevel($('.rate'), () => s.conf, (n) => { s.conf = n; save(); });
  if (!s.text) {
    $('.head p').textContent = s.artist;
    $('.body').innerHTML = `<div class="linked"><p>Only the link is saved for this one.</p><a class="main" href="${esc(s.url)}" target="_blank" rel="noopener">${I.page}Open the chord page</a>
      ${plugin('Song') ? '<button class="quiet" data-again>Try reading the chords again</button>' : ''}<button class="quiet" data-paste>Paste the chords</button></div>`;
    return on($('.body'), { again: () => receive(s.url), paste: () => { draft = { ...s }; go(check, 'raw'); } });
  }
  const draw = () => {
    $('.head p').textContent = [s.artist, s.by ? '' : s.capo ? `capo ${s.capo}` : 'no capo'].filter(Boolean).join(', ');
    $('.body').innerHTML = `<div class="shapes">${[...new Map(shown(s).map((x) => [c.shape(x, S.swaps)?.name ?? x, x])).values()].map(shapeHtml).join('')}</div><div class="sheet">${sheetHtml(s.text, s.by ?? 0)}</div>`;
    $('.sheet').style.setProperty('--size', `${S.size}px`);
    on($('.sheet'), { chord: (x) => sheet(shapeHtml(x), {}, 'one') });
  };
  stepper($('.move'), 'Transpose', () => s.by ?? 0, (n) => { s.by = n; save(); draw(); }, MOVES, signed, (n) => {
    const capo = c.capoFor(s.capo ?? 0, n);
    return !n ? '' : capo > 7 ? 'Different key from the original' : `${capo ? `Capo ${capo}` : 'No capo'} sounds like the original`;
  });
  const size = (d) => { S.size = Math.min(30, Math.max(14, S.size + d)); save(); $('.sheet').style.setProperty('--size', `${S.size}px`); };
  const speed = (d) => { s.speed = Math.min(10, Math.max(1, (s.speed ?? 4) + d)); save(); dock(); };
  const dock = () => {
    $('.dock').innerHTML = scrolling
      ? `<button class="main" data-scroll>${I.stop}Pause</button><button data-speed="-1" aria-label="Slower">−</button><output>Speed ${s.speed ?? 4}</output><button data-speed="1" aria-label="Faster">+</button>`
      : `<button class="main" data-scroll>${I.play}Scroll</button><button data-size="-2" aria-label="Smaller text" style="font-size:14px">A</button><button data-size="2" aria-label="Bigger text" style="font-size:21px">A</button><button data-easier>Easier</button>`;
    on($('.dock'), { size: (d) => size(Number(d)), speed: (d) => speed(Number(d)), easier: () => easierSheet(s, draw), scroll: () => (scrolling ? stopScroll() : startScroll(() => s.speed ?? 4, dock)) });
  };
  draw(); dock();
}

let scrolling = null;
function startScroll(speed, changed) {
  let last = performance.now(), y = scrollY;
  const run = (now) => {
    if (scrolling?.run !== run) return;
    if (Math.abs(scrollY - y) > 2) y = scrollY; // moved by hand: carry on from there
    y += Math.min(now - last, 100) / 1000 * (4 + speed() * 5);
    last = now;
    scrollTo(0, y);
    if (y + innerHeight >= document.documentElement.scrollHeight - 1) return stopScroll();
    requestAnimationFrame(run);
  };
  scrolling = { run, changed };
  changed();
  requestAnimationFrame(run);
}
function stopScroll() { const was = scrolling; scrolling = null; if ($('.dock')) was?.changed(); }

function easierSheet(s, draw) {
  const view = () => {
    const by = s.by ?? 0, orig = c.chordsIn(s.text), best = c.easiest(orig, s.capo ?? 0, S.swaps), capo = c.capoFor(s.capo ?? 0, best);
    const barre = orig.filter((x) => c.isHard(c.move(x, by), S.swaps)).length;
    const better = c.effort(orig, best, S.swaps) < c.effort(orig, by, S.swaps);
    sheet(`<h2>${barre ? `${barre} barre ${barre === 1 ? 'chord' : 'chords'}` : 'No barre chords'}</h2>
      <p>${better ? `Transpose ${signed(best)} is easier. ${capo ? `Capo ${capo}` : 'No capo'} makes it sound like the original.` : 'This is already the easiest way to play it.'}</p>
      ${better ? `<button class="main wide" data-best>Transpose to ${signed(best)}</button>` : ''}
      <label class="switch"><span>Easy swaps<small>Fmaj7 for F, Bm7 for Bm, B7 for B, F#m7 for F#m</small></span><input type="checkbox" role="switch" ${S.swaps ? 'checked' : ''}></label>`,
    { best: () => { s.by = best; save(); show(); toast(`Transposed to ${signed(best)}`); } });
    $('#sheet input').onchange = (e) => { S.swaps = e.target.checked; save(); draw(); view(); };
  };
  view();
}

function more(s) {
  sheet(`<h2>${esc(s.title)}</h2><div class="menu"><button data-edit>${I.edit}Edit</button>
    ${/^https?:/.test(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${I.page}Open the original page</a>` : ''}<button class="bad" data-delete>${I.bin}Delete</button></div>`, {
    edit: () => { draft = { ...s }; go(check); },
    delete: () => { S.songs = S.songs.filter((x) => x !== s); save(); back(); back(); toast(`${s.title} deleted`, 'Undo', () => { S.songs.push(s); save(); if (stack.length === 1) show(); }); },
  });
}

// ---- Adding ----
function add() {
  $('#app').innerHTML = `${bar()}<div class="form"><h1>Add a song</h1><p>Paste the link to a chord page, or paste the chords themselves.</p>
    <textarea aria-label="Link or chords" placeholder="https://" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="main" data-next disabled>Continue</button></div>`;
  const t = $('textarea');
  t.oninput = () => { $('[data-next]').disabled = !t.value.trim(); };
  on($('#app'), { back, next: () => receive(t.value) });
  t.focus();
}

/** A link or a whole chord sheet, typed, pasted or shared from another app. */
async function receive(text) {
  const link = c.chordsIn(text).length > 1 ? '' : c.linkIn(text);
  let found;
  if (link) {
    const r = (await plugin('Song')?.read({ url: link })) ?? {};
    found = (r.page && c.songFrom(JSON.parse(r.page))) || c.songFromLink(link, r.name);
    found.url = link;
  } else if (c.chordsIn(text).length) found = { url: '', title: '', artist: '', capo: c.capoIn(text), text: c.noCapoLine(text.replace(/\r/g, '')) };
  if (!found) return toast("Couldn't find chords in that. Chord names need to sit above the words.");
  const old = found.url && S.songs.find((s) => s.url === found.url);
  draft = old ? { ...old, ...(found.text && { text: found.text, capo: found.capo }) } : { conf: 3, ...found };
  if (old) toast(found.text ? 'You already have this one. Saving updates it.' : 'You already have this one');
  if (stack.at(-1).to === check) stack.pop();
  go(check);
}

function check(start) {
  const d = draft;
  let raw = start === 'raw', pic = d.id && localStorage.getItem(coverKey(d.id));
  $('#app').innerHTML = `${bar()}<div class="form"><h1>${d.id ? 'Edit song' : 'Check and save'}</h1>
    <label>Title<input name="title" value="${esc(d.title)}" autocomplete="off"></label><label>Artist<input name="artist" value="${esc(d.artist)}" autocomplete="off"></label>
    <section><h2>How confident are you?</h2><div class="rate"></div></section>
    <label class="own"><span class="pic"></span><span>Choose your own cover<small>Or leave it, and the app looks for the album cover</small></span><input type="file" accept="image/*"></label>
    <div class="step move"></div><div class="step capo"></div>
    <section class="preview"></section></div><div class="save"><button class="main" data-save>Save song</button></div>`;
  const drawPic = () => { $('.own .pic').innerHTML = pic ? `<img class="cover" src="${esc(pic)}" alt="">` : coverHtml({ ...d, id: 0 }); };
  const preview = () => {
    $('.preview').innerHTML = `<header><h2>Chords</h2><button data-raw>${raw ? 'Done' : d.text ? 'Fix a chord' : 'Paste chords'}</button></header>${raw && d.by ? '<p>These are the original chords. Transpose is added on top.</p>' : ''}${raw ? `<textarea class="raw" aria-label="Chords and words" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(d.text)}</textarea>`
      : d.text ? `<div class="sheet">${sheetHtml(d.text, d.by ?? 0)}</div>` : "<p>The chords weren't read, so this saves the link. You can open the page from the song.</p>"}`;
    if (raw) $('.raw').oninput = (e) => { d.text = e.target.value; };
    on($('.preview'), { raw: () => { raw = !raw; preview(); } });
  };
  for (const i of document.querySelectorAll('.form input[name]')) i.oninput = () => { d[i.name] = i.value; };
  $('.own input').onchange = (e) => e.target.files[0] && ownCover(e.target.files[0], (x) => { pic = x; drawPic(); });
  askLevel($('.rate'), () => d.conf, (n) => { d.conf = n; });
  stepper($('.move'), 'Transpose', () => d.by ?? 0, (n) => { d.by = n; preview(); }, MOVES, signed);
  stepper($('.capo'), 'Capo fret', () => d.capo ?? 0, (n) => { d.capo = n; }, [0, 11], (n) => n || 'None');
  on($('#app'), {
    back,
    save: () => {
      if (!d.title.trim()) { $('[name=title]').focus(); return toast('Give the song a title first'); }
      if (!d.text.trim() && !d.url) return toast('Add the chords first');
      const old = songById(d.id);
      Object.assign(d, { id: d.id ?? Date.now(), title: d.title.trim(), artist: d.artist.trim(), text: d.text.trimEnd() });
      if (old && (old.title !== d.title || old.artist !== d.artist)) {
        delete d.noCover;
        if (pic === localStorage.getItem(coverKey(d.id))) { pic = null; localStorage.removeItem(coverKey(d.id)); }
      }
      S.songs = [...S.songs.filter((s) => s.id !== d.id), d];
      save();
      if (pic) try { localStorage.setItem(coverKey(d.id), pic); } catch { toast("Couldn't save the cover. The app's storage is full."); }
      stack = [{ to: home }]; go(song, d.id);
      findCover(d);
      toast('Saved on this phone');
    },
  });
  drawPic(); preview();
}

// ---- Start ----
show();
plugin('App')?.addListener('backButton', back);
plugin('Song')?.addListener('shared', (e) => receive(e.text));
if (plugin('App')) (async () => {
  try {
    const { tag_name: tag } = await (await fetch(`https://api.github.com/repos/${REPO}/releases/latest`)).json();
    if (Number(tag.split('.').pop()) > Number((await plugin('App').getInfo()).build)) { release = `https://github.com/${REPO}/releases/latest/download/GuitarHub.apk`; if (stack.length === 1) show(); }
  } catch { /* offline */ }
})();
// Songs saved without internet get their cover the next time the app opens.
for (const s of S.songs) findCover(s);
