import assert from 'node:assert/strict';
import * as c from './core.js';

const eq = assert.deepEqual;
// Telling chords from words
for (const x of ['A', 'Am', 'Asus2', 'Cmaj7', 'G/B', 'A/C#', 'F#m7', 'Bbadd9', 'E7#9', 'Dm7b5', '(G)', 'C*']) assert(c.isChord(x), x);
for (const x of ['Add', 'Bad', 'Am I', 'Go', 'Dad', 'H', 'Face', 'Chorus']) assert(!c.isChord(x), x);
assert(c.isChordLine('G   D/F#  Em  x2') && c.isChordLine('| G | C  D |') && !c.isChordLine('A man') && !c.isChordLine('x2'));

// A chord keeps its place in the word it sits over
const line = (t) => c.parse(t)[0].words;
eq(line('G         C\nHello my friend'), [[['G', 'Hello ']], [['', 'my ']], [['', 'f'], ['C', 'riend']]]);
eq(line('     G\nHello my'), [[['', 'Hello ']], [['G', 'my']]]);
eq(line('G        D\nHello'), [[['G', 'Hello']], [['D', '']]]);
eq(line('G  C  D'), [[['G', '']], [['C', '']], [['D', '']]]);
eq(c.parse('[Verse 1]\nG\nhi\n\n\n[Chorus]\nC').map((b) => b.type), ['section', 'line', 'gap', 'section', 'line']);
eq(c.parse('Intro: G C\nChorus:\nBridge x2').map((b) => b.type), ['section', 'line', 'section', 'section']);
eq(c.parse('e|--0--2--|\nB|--1--3--|').length, 1);
// No lyric letter goes missing
const lyric = 'One two  three, four';
eq(line(`G  C   Am7     D  E\n${lyric}`).flat().map(([, t]) => t).join(''), lyric);

// Keys, capo and shapes
eq([c.move('G/B', 2), c.move('Am7', 3), c.move('Bb', -1), c.move('x2', 3)], ['A/C#', 'Cm7', 'A', 'x2']);
eq(c.capoFor(1, -2), 3);
eq(c.shape('F').name, 'Fmaj7');
eq(c.shape('F', false), { name: 'F', frets: '133211', barre: true });
eq(c.shape('Bb', false).frets, 'x13331');
eq(c.shape('Cm').frets, 'x35543');
eq(c.shape('C#m7').frets, 'x46454');
eq(c.shape('D/A').name, 'D');
eq(c.shape('Gadd9').name, 'G');
eq(c.shape('Bdim'), null);
for (const x of ['Ab', 'D#m', 'Gb', 'Gm', 'Ebmaj7', 'Csus2', 'Fm']) assert(c.shape(x)?.barre, x);
const by = c.easiest(['Bb', 'Eb', 'F', 'Gm'], 0, false);
eq([by, c.capoFor(0, by)], [-3, 3]); // G C D Em with a capo on 3
eq(c.easiest(['Bb', 'Eb', 'F', 'Gm'], 0, true), -3); // not A, which needs a swap
eq(c.noCapoLine('Capo 2\n\nG  C\nhi'), 'G  C\nhi');
eq(c.easiest(['G', 'C', 'D'], 2, true), 0);

// Pages
const song = c.songFrom({ title: 'Song', artist: 'Someone', capo: 1, text: '[Verse]\r\n[tab][ch]G[/ch]   [ch]C[/ch]\r\nla la la[/tab]' });
eq([song.text, song.capo], ['[Verse]\nG   C\nla la la', 1]);
const page = c.songFrom({ name: 'SONG CHORDS by Some One @ Ultimate-Guitar.Com', body: 'Menu\nLog in\nCapo: 2nd fret\n[Verse]\nG  C\nla\nD  G\nla\nEm C\nla la\nComments\nGreat' });
eq([page.title, page.artist, page.capo, page.text.split('\n')[0], page.text.split('\n').at(-1)], ['Song', 'Some One', 2, '[Verse]', 'la la']);
eq(c.songFrom({ body: 'nothing here' }), null);
eq(c.splitTitle('Some One - Song Chords | Site'), { title: 'Song', artist: 'Some One' });
eq(c.linkIn('Look: https://a.b/c-1 now'), 'https://a.b/c-1');

// Links that can't be read, and covers
eq(c.songFromLink('https://tabs.ultimate-guitar.com/tab/some-one/a-song-chords-123'), { url: 'https://tabs.ultimate-guitar.com/tab/some-one/a-song-chords-123', capo: 0, text: '', title: 'A Song', artist: 'Some One' });
eq(c.songFromLink('https://x.y/z', 'Some One - Song Chords').title, 'Song');
const art = (trackName, artistName) => ({ trackName, artistName, artworkUrl100: `https://x/${trackName}/100x100bb.jpg` });
eq(c.coverIn([art('Song', 'Cover Band'), art('Song (Live)', 'Some One'), art('Song', 'Some One')], 'song', 'some one'), 'https://x/Song/200x200bb.jpg');
eq(c.coverIn([art('Song', 'Cover Band')], 'Song', 'Some One'), '');

// Picking
const songs = [{ id: 1, conf: 5, played: 9 }, { id: 2, conf: 4, played: 1 }, { id: 3, conf: 2 }];
eq([c.pick(songs, 2).id, c.pick(songs, 1).id, c.pick([], 1), c.pick([songs[2]], 3).id], [1, 2, undefined, 3]);
console.log('ok');
