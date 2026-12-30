// Reads chord sheets and works out shapes. No screen or phone code here, so test.mjs can run it.

const CHORD = /^\(?([A-G][#b]?)((?:maj|min|dim|aug|sus|add|m|M|\+|°|ø|[#b]?\d+|[()])*)(?:\/([A-G][#b]?))?\)?\*?$/;
const FILLER = /^(?:x\d+|\d+x|\(x?\d+x?\)|[-–|:/%*.,]+|N\.?C\.?)$/i;
const SECTION = /^(?:intro|verse|pre-?chorus|chorus|post-?chorus|refrain|bridge|solo|instrumental|interlude|break|hook|outro|ending|coda|tag)\b[\s\d.]*(?:\(?x\d+\)?)?$/i;
const TAB = /^(?=(?:[^-]*-){4})\s*[A-Ga-g]?[#b]?\s*[|:]?[-\d\s|hpbrsx~/\\()^]+$/;

export const isChord = (t) => CHORD.test(t);
export function isChordLine(line) {
  const t = line.trim().split(/[\s|]+/).filter(Boolean);
  return t.some(isChord) && t.every((x) => isChord(x) || FILLER.test(x));
}

/** "[Verse 1]", "Chorus:", "Bridge x2" or "Intro: G C" as [name, what follows it]. */
function heading(line) {
  const l = line.trim();
  if (SECTION.test(l)) return [l, ''];
  const m = l.match(/^\[([^\]]+)\]\s*(.*)$/) ?? l.match(/^([^:]+):\s*(.*)$/);
  if (!m || isChord(m[1]) || (l[0] !== '[' && !SECTION.test(m[1])) || (m[2] && !isChordLine(m[2]))) return null;
  return [m[1].trim(), m[2]];
}

/** Turns "chords over lyrics" text into blocks the screen can wrap without losing where a chord lands. */
export function parse(text) {
  const lines = text.replace(/\r/g, '').replace(/\u00a0/g, ' ').split('\n').map((l) => l.replace(/\t/g, '    ').trimEnd());
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    let l = lines[i];
    const top = heading(l);
    if (top) {
      out.push({ type: 'section', text: top[0] });
      l = top[1];
      if (!l) continue;
    }
    if (!l.trim()) { if (out.length && out.at(-1).type !== 'gap') out.push({ type: 'gap' }); }
    else if (TAB.test(l)) {
      if (out.at(-1)?.type === 'tab') out.at(-1).text += `\n${l}`;
      else out.push({ type: 'tab', text: l });
    } else if (isChordLine(l)) {
      const next = lines[i + 1] ?? '';
      const lyric = next.trim() && !isChordLine(next) && !TAB.test(next) && !heading(next);
      if (lyric) i += 1;
      out.push({ type: 'line', words: pair(l, lyric ? next : '') });
    } else out.push({ type: 'line', words: pair('', l) });
  }
  while (out.at(-1)?.type === 'gap') out.pop();
  return out;
}

// One entry per word, each a list of [chord, letters], so a line only ever breaks between words.
function pair(chords, lyric) {
  const at = [...chords.matchAll(/[^\s|]+/g)].map((m) => ({ i: m.index, c: m[0] }));
  const words = [];
  for (const m of lyric.matchAll(/\S+\s*/g)) {
    const end = m.index + m[0].length, solid = m.index + m[0].trimEnd().length;
    const word = [['', '']];
    let from = m.index;
    // Before the word starts, or inside it. A chord over the space after it belongs to the next word.
    while (at.length && (at[0].i < solid || (at[0].i < end && end === lyric.length))) {
      const cut = Math.min(Math.max(at[0].i, from), solid);
      word.at(-1)[1] += lyric.slice(from, cut);
      word.push([at.shift().c, '']);
      from = cut;
    }
    word.at(-1)[1] += lyric.slice(from, end);
    words.push(word.filter(([c, t]) => c || t));
  }
  for (const { c } of at) words.push([[c, '']]);
  return words;
}

export const chordsIn = (text) =>
  [...new Set(parse(text).flatMap((b) => (b.type === 'line' ? b.words.flat().map(([c]) => c.replace(/[()*]/g, '')) : [])).filter(isChord))];

// ---- Moving the key ----
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mod = (n) => ((n % 12) + 12) % 12;
const pitch = (n) => mod(STEP[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0));
export const move = (chord, by) => {
  if (!by || !isChord(chord)) return chord;
  return chord.replace(/^(\(?)([A-G][#b]?)/, (_, p, r) => p + NAMES[mod(pitch(r) + by)]).replace(/\/([A-G][#b]?)/, (_, r) => `/${NAMES[mod(pitch(r) + by)]}`);
};
/** Where the capo goes so moved shapes still sound like the saved page. */
export const capoFor = (capo, by) => mod(capo - by);

// ---- Shapes. The open ones and the swaps are the same as in the guitar coach app. ----
const OPEN = {
  C: 'x32010', Cadd9: 'x32030', C7: 'x32310', Cmaj7: 'x32000', D: 'xx0232', Dm: 'xx0231', D7: 'xx0212', Dmaj7: 'xx0222', Dsus2: 'xx0230', Dsus4: 'xx0233', Dm7: 'xx0211',
  E: '022100', Em: '022000', Em7: '022030', E7: '020100', Esus4: '022200', Fmaj7: 'xx3210', G: '320003', G7: '320001', Gsus4: '330013', Gmaj7: '320002', A: 'x02220', Am: 'x02210',
  A7: 'x02020', Am7: 'x02010', Amaj7: 'x02120', Asus2: 'x02200', Asus4: 'x02230', Bm7: 'x20202', B7: 'x21202', 'F#m7': '2x2220',
  'G/B': 'x20003', 'C/G': '332010', 'C/E': '032010', 'D/F#': '2x0232', 'Am/G': '3x2210', 'A/C#': 'x42220', 'C/B': 'x22010', 'Em/D': 'xx0000',
};
export const SWAP = { F: 'Fmaj7', Bm: 'Bm7', B: 'B7', 'F#m': 'F#m7' };
const FORMS = {
  '': ['022100', 'x02220'], m: ['022000', 'x02210'], 7: ['020100', 'x02020'], m7: ['020000', 'x02010'], maj7: ['021100', 'x02120'], sus4: ['022200', 'x02230'], sus2: [null, 'x02200'],
};
const tidy = (q) => q.replace(/[()]/g, '').replace(/^M(?=7)/, 'maj').replace(/^min/, 'm').replace(/^M$|^maj$/, '').replace(/^sus$/, 'sus4').replace(/^add2$/, 'add9');

/** { name, frets, barre } for a chord. `name` differs from the chord when a simpler one stands in for it. */
export function shape(chord, swaps = true) {
  const m = chord.match(CHORD);
  if (!m) return null;
  const root = m[1], q = tidy(m[2]), low = NAMES[pitch(root)];
  const full = low + q + (m[3] ? `/${NAMES[pitch(m[3])]}` : '');
  if (OPEN[full]) return { name: chord, frets: OPEN[full], barre: false };
  const plain = low + q, spelled = m[3] || m[1] !== low ? low + q : chord;
  if (swaps && SWAP[plain]) return { name: SWAP[plain], frets: OPEN[SWAP[plain]], barre: false };
  if (OPEN[plain]) return { name: spelled, frets: OPEN[plain], barre: false };
  // Nothing open: slide a movable shape up. Fancier chords fall back to the plain one with the same feel.
  const kind = FORMS[q] ? q : /^maj(9|11|13)/.test(q) ? 'maj7' : /^m(?!aj)(9|11|13)/.test(q) ? 'm7' : /^(9|11|13)/.test(q) ? '7' : /^m(?!aj)(6|add)/.test(q) ? 'm' : /^(6|add|5)/.test(q) ? '' : null;
  if (kind === null) return null;
  if (kind !== q) return { ...shape(root + kind, swaps) };
  const [e, a] = FORMS[kind].map((f, i) => f && { f, at: mod(pitch(root) - (i ? 9 : 4)) || 12 });
  const { f, at } = !e || a.at < e.at ? a : e;
  return { name: root + kind, frets: [...f].map((x) => (x === 'x' ? x : (Number(x) + at).toString(36))).join(''), barre: true };
}
export const isHard = (chord, swaps) => { const s = shape(chord, swaps); return !s || s.barre; };

/** How awkward the chords are after moving them. A swap counts half: playable, but not the real chord. */
export const effort = (chords, by, swaps) =>
  chords.reduce((n, x) => { const m = move(x, by), s = shape(m, swaps); return n + (!s || s.barre ? 1 : swaps && SWAP[m] ? 0.5 : 0); }, 0);

/** The easiest move that a capo up to fret 7 can still bring back to the right pitch. */
export const easiest = (chords, capo, swaps) =>
  [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6]
    .filter((by) => by === 0 || capoFor(capo, by) <= 7)
    .reduce((best, by) => (effort(chords, by, swaps) < effort(chords, best, swaps) ? by : best), 0);

// ---- Adding a song ----
export const linkIn = (s) => s.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? '';
export const capoIn = (s) => { const n = Number(s.match(/capo\W*(?:on\W*)?(?:fret\W*)?(\d{1,2})/i)?.[1]); return n > 0 && n < 12 ? n : 0; };

// The app shows the capo itself, and a line in the sheet would be wrong once the shapes move.
export const noCapoLine = (s) => s.replace(/^[ \t]*capo\b.{0,24}$\n?/gim, '').replace(/^\s*\n/, '').trimEnd();

/** "MEWS CHORDS by Gracie Abrams @ Ultimate-Guitar.Com" and friends. */
export function splitTitle(raw) {
  const s = (raw ?? '').replace(/\s*(?:@|\||–|—| - (?=[^-]*(?:\.(?:com|net|org)|ultimate guitar)\b[^-]*$)).*$/i, '').trim();
  const by = s.match(/^(.*?)\s*\b(?:guitar\s+)?(?:chords?|tabs?)?(?:\s*\(.*?\))?\s+by\s+(.+)$/i);
  const cut = (x) => x.replace(/\s*\b(?:guitar\s+)?(?:chords?|tabs?|lyrics)\b.*$/i, '').trim();
  const calm = (x) => (x === x.toUpperCase() ? x.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : x);
  if (by) return { title: calm(cut(by[1])), artist: cut(by[2]) };
  const [artist, ...rest] = s.split(/\s+-\s+/);
  return rest.length ? { title: calm(cut(rest.join(' - '))), artist: cut(artist) } : { title: calm(cut(s)), artist: '' };
}

/** Cuts a whole page's text down to the sheet: from just above the first chord line to just below the last. */
export function trimPage(text) {
  const l = text.replace(/\r/g, '').split('\n');
  const hits = l.map((x, i) => (isChordLine(x) && x.trim().length > 1 ? i : -1)).filter((i) => i >= 0);
  if (hits.length < 3) return '';
  let from = hits[0];
  if (heading(l[from - 1] ?? '')) from -= 1;
  return l.slice(from, hits.at(-1) + 2).join('\n').trim();
}

/** What extract.js found on a page, as a song ready to check. Null when there is no sheet in it. */
export function songFrom({ url = '', title = '', artist = '', name = '', key = '', capo, text = '', body = '' }) {
  const clean = text.replace(/\[\/?(?:ch|tab)\]/g, '').replace(/\r/g, '');
  const sheet = clean.split('\n').filter(isChordLine).length ? clean.trim() : trimPage(body);
  if (!sheet) return null;
  const guess = splitTitle(name);
  return { url, title: title || guess.title, artist: artist || guess.artist, key, capo: Number(capo) || capoIn(`${text}\n${body}`), text: noCapoLine(sheet) };
}

/** A song for a page that couldn't be read. Ultimate Guitar links have the names in them. */
export function songFromLink(url, name = '') {
  const m = url.match(/ultimate-guitar\.com\/tab\/([^/]+)\/(.+?)-(?:chords|tabs?|ukulele|official|pro|power|bass|drums)\b/i);
  const words = (x) => decodeURIComponent(x).replace(/-/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return { url, capo: 0, text: '', ...(m ? { title: words(m[2]), artist: words(m[1]) } : splitTitle(name)) };
}

/** The artwork address from an iTunes search, only when both the artist and the title match. */
export function coverIn(results, title, artist) {
  const flat = (x) => (x ?? '').normalize('NFKD').toLowerCase().replace(/\(.*?\)|[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  const [t, a] = [flat(title), flat(artist)];
  if (!t || !a) return '';
  const mine = results.filter((r) => r.artworkUrl100 && flat(r.artistName).includes(a) && flat(r.trackName).startsWith(t));
  return (mine.find((r) => r.trackName.trim().toLowerCase() === title.trim().toLowerCase()) ?? mine[0])?.artworkUrl100.replace(/^http:/, 'https:').replace('100x100', '200x200') ?? '';
}

/** A song I'm confident with, leaning to ones I haven't opened for a while, never the same twice in a row. */
export function pick(songs, last, random = Math.random) {
  const best = Math.min(4, Math.max(...songs.map((s) => s.conf)));
  const good = songs.filter((s) => s.conf >= best);
  const pool = good.length > 1 ? good.filter((s) => s.id !== last) : good;
  pool.sort((a, b) => (a.played ?? 0) - (b.played ?? 0));
  return pool[Math.floor(random() * Math.ceil(pool.length * 0.6))];
}
