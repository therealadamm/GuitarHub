// Runs inside the chord page. Gives back what it found as JSON, or '' while the page has no chords yet.
(() => {
  const name = document.querySelector('meta[property="og:title"]')?.content || document.title;
  const url = location.href.split('#')[0];
  try { // Ultimate Guitar keeps the whole sheet in one attribute, and in one object once the page is running
    const d = window.UGAPP?.store?.page?.data ?? JSON.parse(document.querySelector('.js-store').dataset.content).store.page.data;
    const text = d.tab_view.wiki_tab.content;
    if (/\[ch\]/.test(text)) return JSON.stringify({ url, name, title: d.tab.song_name, artist: d.tab.artist_name, key: d.tab.tonality_name, capo: d.tab_view.meta?.capo, text });
  } catch { /* another site, or they changed it: read what is on the page */ }
  const line = /^\s*[|(]?(?:[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|\+|\d)*(?:\/[A-G][#b]?)?\)?[\s|]*)+$/;
  const count = (s) => s.split('\n').filter((l) => line.test(l)).length;
  const text = [...document.querySelectorAll('pre')].map((p) => p.innerText).filter((s) => count(s)).join('\n\n');
  const body = document.body?.innerText ?? '';
  if (count(text) > 2) return JSON.stringify({ url, name, text, body });
  return count(body) > 3 ? JSON.stringify({ url, name, body }) : '';
})()
