'use strict';
/* "==marked== and {red:coloured}" -> lines of runs [{ text, color, marker }] */
(function () {
  const MARKERS = { yellow: '#ffec99', green: '#b2f2bb', blue: '#a5d8ff', pink: '#fcc2d7' };
  const COLORS = { red: '#e03131', blue: '#1971c2', green: '#2f9e44', orange: '#e8590c', violet: '#6741d9', grey: '#868e96' };
  const TOKEN = new RegExp(`==(?:(${Object.keys(MARKERS).join('|')}):)?|\\{(${Object.keys(COLORS).join('|')}):|\\}`, 'g');

  function parseLine(line) {
    const runs = [];
    let color = null, marker = null, from = 0;
    const flush = (to) => {
      if (to > from) runs.push({ text: line.slice(from, to), color, marker });
    };
    TOKEN.lastIndex = 0;
    let m;
    while ((m = TOKEN.exec(line))) {
      const rest = line.slice(m.index + m[0].length);
      if (m[0] === '}') {
        if (!color) continue; // an ordinary brace
        flush(m.index); color = null;
      } else if (m[2]) {
        if (color || !rest.includes('}')) continue;
        flush(m.index); color = m[2];
      } else {
        // An opening == must be followed by something and closed later, so "a == b" stays as typed.
        if (!marker && !(/^\S/.test(rest) && /\S==/.test(rest))) continue;
        if (marker && /\s$/.test(line.slice(0, m.index))) continue;
        flush(m.index);
        marker = marker ? null : m[1] ?? 'yellow';
        if (!marker && m[1]) TOKEN.lastIndex -= m[1].length + 1;
      }
      from = TOKEN.lastIndex;
    }
    flush(line.length);
    return runs;
  }

  const parse = (text) => text.split('\n').map(parseLine);
  const api = { parse, MARKERS, COLORS };
  if (typeof module !== 'undefined') module.exports = api;
  else (globalThis.C2E ??= {}).marks = api;
})();
