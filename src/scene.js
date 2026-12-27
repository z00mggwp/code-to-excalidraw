'use strict';
/* Runs of coloured text -> Excalidraw elements. Every run is its own free text element, because
   Excalidraw has one colour per element. Free text also keeps the width measured here on paste. */
(function () {
  const LINE_HEIGHT = 1.25;
  const FONTS = { hand: 5, normal: 6, code: 8 };
  const THEMES = {
    light: { paper: '#f8f9fa', edge: '#1e1e1e', plain: '#1e1e1e', keyword: '#6741d9', string: '#2f9e44', number: '#e8590c', comment: '#868e96', function: '#1971c2', type: '#c2255c', mark: '#ffec99' },
    dark: { paper: '#212529', edge: '#1e1e1e', plain: '#e9ecef', keyword: '#b197fc', string: '#8ce99a', number: '#ffc078', comment: '#909296', function: '#74c0fc', type: '#faa2c1', mark: '#5c5324' },
  };

  const wide = (c) => /[\u1100-\u115F\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60\p{Extended_Pictographic}]/u.test(c);
  /* Fallback when no canvas is available. */
  const estimate = (s, size) => [...s].reduce((w, c) => w + (wide(c) ? 1.1 : 0.6), 0) * size;

  function factory(random) {
    const int = () => Math.floor(random() * 2 ** 31);
    const id = () => `c2e-${int().toString(36)}${int().toString(36)}`;
    const group = id();
    const elements = [];
    const add = (type, x, y, width, height, extra) => {
      elements.push({
        id: id(), type, x, y, width, height, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid',
        roughness: 1, opacity: 100, groupIds: [group], frameId: null, roundness: null, seed: int(), version: 1, versionNonce: int(), isDeleted: false, boundElements: null, updated: 1, link: null, locked: false, ...extra,
      });
    };
    const text = (value, x, y, width, fontSize, font, color) => add('text', x, y, width, fontSize * LINE_HEIGHT, {
      strokeColor: color, text: value, originalText: value, fontSize, fontFamily: FONTS[font], textAlign: 'left', verticalAlign: 'top', containerId: null, lineHeight: LINE_HEIGHT, autoResize: true,
    });
    return { elements, add, text };
  }

  function limit(lines) {
    if (lines.length > 300 || lines.reduce((n, l) => n + l.reduce((m, r) => m + r.text.length, 0), 0) > 20000) {
      throw new Error('That is too long for a drawing. The limit is 300 lines or 20,000 characters.');
    }
  }

  /* "2, 4-6" -> Set {2,4,5,6} */
  function lineSet(spec) {
    const set = new Set();
    for (const part of String(spec).split(',')) {
      const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
      if (m) for (let n = Number(m[1]); n <= Math.min(Number(m[2] ?? m[1]), 300); n++) set.add(n);
    }
    return set;
  }

  /* lines: [[{ text, kind }]] from the highlighter */
  function code(lines, { theme = 'light', fontSize = 20, numbers = false, frame = true, title = '', marked = '', tab = 4, roughness = 1, measure = estimate, random = Math.random } = {}) {
    limit(lines);
    const T = THEMES[theme] ?? THEMES.light;
    const { elements, add, text } = factory(random);
    const ch = measure('m'.repeat(10), fontSize) / 10;
    const rowHeight = fontSize * LINE_HEIGHT;
    const gutter = numbers ? (String(lines.length).length + 2) * ch : 0;

    // Cut each line into runs of one colour, placed by column so that the grid stays aligned.
    let columns = 0;
    const rows = lines.map((line) => {
      const runs = [];
      let col = 0;
      for (const token of line) {
        for (const c of token.text) {
          if (c === ' ' || c === '\t') { col += c === '\t' ? tab - (col % tab) : 1; continue; }
          const last = runs[runs.length - 1];
          const big = wide(c);
          if (last && last.kind === token.kind && !big && !last.big && col - last.end <= 8) {
            last.text += ' '.repeat(col - last.end) + c;
          } else runs.push({ text: c, kind: token.kind, col, big });
          col += big ? 2 : 1;
          runs[runs.length - 1].end = col;
        }
      }
      columns = Math.max(columns, col);
      return runs;
    });

    const pad = fontSize;
    const bar = frame ? fontSize * 2 : 0;
    const width = Math.ceil(Math.max(columns * ch + gutter, title ? measure(title, fontSize * 0.8) + 5 * fontSize : 0, 8 * ch)) + pad * 2;
    const height = rows.length * rowHeight + pad * 1.6 + bar;
    add('rectangle', 0, 0, width, height, { backgroundColor: T.paper, strokeColor: T.edge, roughness, roundness: { type: 3 } });
    if (frame) {
      ['#ff8787', '#ffd43b', '#69db7c'].forEach((color, i) => add('ellipse', pad + i * fontSize * 0.9, fontSize * 0.75, fontSize * 0.6, fontSize * 0.6, { backgroundColor: color, strokeColor: color, roughness }));
      if (title) text(title, (width - measure(title, fontSize * 0.8)) / 2, fontSize * 0.55, measure(title, fontSize * 0.8), fontSize * 0.8, 'code', T.comment);
    }
    const top = bar + pad * 0.8;
    const mark = lineSet(marked);
    rows.forEach((runs, r) => {
      if (mark.has(r + 1)) add('rectangle', pad / 2, top + r * rowHeight, width - pad, rowHeight, { backgroundColor: T.mark, strokeColor: 'transparent', roughness: 0 });
      const y = top + r * rowHeight;
      if (numbers) {
        const n = String(r + 1);
        text(n, pad + gutter - 2 * ch - measure(n, fontSize), y, measure(n, fontSize), fontSize, 'code', T.comment);
      }
      for (const run of runs) text(run.text, pad + gutter + run.col * ch, y, measure(run.text, fontSize), fontSize, 'code', T[run.kind] ?? T.plain);
    });
    return elements;
  }

  /* lines: [[{ text, color, marker }]] from the marks parser */
  function prose(lines, { font = 'hand', fontSize = 28, markers = {}, colors = {}, roughness = 1, measure = estimate, random = Math.random } = {}) {
    limit(lines);
    const { elements, add, text } = factory(random);
    const rowHeight = fontSize * LINE_HEIGHT;
    const behind = [];
    const front = [];
    lines.forEach((runs, r) => {
      let before = '';
      for (const run of runs) {
        const lead = run.text.length - run.text.trimStart().length;
        const value = run.text.trim();
        const x = measure(before + run.text.slice(0, lead), fontSize);
        before += run.text;
        if (!value) continue;
        const w = measure(value, fontSize);
        if (run.marker) behind.push([x - 3, r * rowHeight + 1, w + 6, rowHeight - 2, markers[run.marker]]);
        front.push([value, x, r * rowHeight, w, colors[run.color] ?? '#1e1e1e']);
      }
    });
    for (const [x, y, w, h, color] of behind) add('rectangle', x, y, w, h, { backgroundColor: color, strokeColor: 'transparent', roughness });
    for (const [value, x, y, w, color] of front) text(value, x, y, w, fontSize, font, color);
    return elements;
  }

  const clipboard = (elements) => JSON.stringify({ type: 'excalidraw/clipboard', elements, files: {} });
  const file = (elements) => JSON.stringify({ type: 'excalidraw', version: 2, source: 'code-to-excalidraw', elements, appState: { viewBackgroundColor: '#ffffff' }, files: {} }, null, 2);

  const api = { code, prose, clipboard, file, lineSet, estimate, THEMES, LINE_HEIGHT };
  if (typeof module !== 'undefined') module.exports = api;
  else (globalThis.C2E ??= {}).scene = api;
})();
