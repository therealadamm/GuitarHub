<p align="center"><img src="icon.png" width="88" alt="GuitarHub app icon"></p>

<h1 align="center">GuitarHub</h1>

<p align="center">Every song I play on guitar in one place, with its chords, cover and how confident I am with it. An Android app for one person.</p>

<p align="center">
  <img src="screenshots/home.png" width="190" alt="A list of songs with covers and coloured confidence bars, under a guitar">
  <img src="screenshots/song.png" width="190" alt="A song with its confidence level, chord shapes and chords over the words">
  <img src="screenshots/easier.png" width="190" alt="A suggestion to transpose the song so it has no barre chords">
</p>

## What it does

- Share a chord page from Chrome, or paste its link. The app opens the page, reads the title, artist, capo and chords, and closes the page again. I check it and save.
- If a page can't be read, the song is saved with a link that opens the website. I can try again later, or paste the chords in.
- Songs saved with their chords open without internet.
- Each song has a confidence level from 1 (red) to 5 (green). The list starts with the songs I'm most confident with.
- Album covers come from Apple's song search. I can choose my own picture, and songs with neither get a drawn one.
- Strumming the guitar on the home screen picks a song I'm confident with, leaning towards ones I haven't opened in a while.
- Chords stay over the right word at any text size. Tapping a chord shows its shape.
- The page can scroll by itself, and the screen stays on while a song is open.
- **Transpose** moves the chords up or down, like on the chord websites. Each song remembers its setting, and the app says which capo fret makes it sound like the original.
- **Easier** suggests the transpose with the fewest barre chords. Easy swaps, such as Fmaj7 for F, can be turned off.

## Where songs are kept

Songs stay on the phone. The app has no account and no server, and this repo has no songs in it apart from the old folk songs in the screenshots. The app connects to the chord pages I open, to Apple with a song's title and artist to find its cover, and to GitHub to check for a new version.

## Install

Open **Releases** on an Android phone and install `GuitarHub.apk`. Every push to `main` builds a new version, and the app shows "New version ready" when there is one. Updates keep the saved songs.

To run your own copy, fork this repo, change `REPO` in `app.js`, and replace `native/guitarhub.jks` with your own signing key. The key here and its password are public, so anyone could sign an app with it. Only install GuitarHub from this repo's Releases page.

## The code

| File | What it's for |
|---|---|
| `core.js` | Reads chord sheets, changes keys, finds shapes |
| `extract.js` | Runs inside a chord page and pulls out the chords |
| `app.js`, `styles.css` | The screens |
| `guitar.js` | The strings on the home screen |
| `native/` | Android parts: page reader, sharing from Chrome, keeping the screen on |

`npm test` checks `core.js`. The chord shapes come from my [guitar coach app](https://github.com/therealadamm/guitar), and the font is Instrument Sans.
