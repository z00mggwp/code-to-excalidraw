'use strict';
(function () {
  const { highlight: H, marks: M, scene: S } = globalThis.C2E;
  const $ = (id) => document.getElementById(id);
  const SVG = 'http://www.w3.org/2000/svg';
  const EXAMPLE = {
    code: 'def retry(fn, times=3):\n    """Call fn until it works."""\n    for attempt in range(times):\n        try:\n            return fn()\n        except TimeoutError:\n            print(f"attempt {attempt + 1} failed")\n    raise RuntimeError("gave up")',
    words: 'Cache ==invalidation== is one of the\n{red:two hard things} in computer science.\nThe other is ==green:naming things==.',
  };
  const NAMES = { javascript: 'JavaScript / TypeScript', python: 'Python', go: 'Go', rust: 'Rust', java: 'Java, C, C++, C#', sql: 'SQL', shell: 'Shell', yaml: 'YAML', json: 'JSON', text: 'Plain text' };
  // The same font files Excalidraw uses, so positions match what you get there.
  const FAMILY = { hand: '"T2E Excalifont", cursive', normal: '"T2E Nunito", sans-serif', code: '"T2E ComicShanns", monospace' };
  const FONT_OF = { 5: 'hand', 6: 'normal', 8: 'code' };
  const context = document.createElement('canvas').getContext('2d');
  let elements = null;

  const mode = () => document.querySelector('input[name="mode"]:checked').value;
  const measure = (font) => (text, size) => {
    context.font = `${size}px ${FAMILY[font]}`;
    return context.measureText(text).width;
  };

  function svg(name, attrs, text) {
    const e = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function draw() {
    const width = Math.ceil(Math.max(...elements.map((e) => e.x + e.width)));
    const height = Math.ceil(Math.max(...elements.map((e) => e.y + e.height)));
    const root = svg('svg', { viewBox: `-6 -6 ${width + 12} ${height + 12}`, width: width + 12, height: height + 12, role: 'img', 'aria-label': 'Preview of the drawing' });
    for (const e of elements) {
      const paint = { fill: e.backgroundColor === 'transparent' ? 'none' : e.backgroundColor, stroke: e.strokeColor === 'transparent' ? 'none' : e.strokeColor };
      if (e.type === 'rectangle') root.append(svg('rect', { x: e.x, y: e.y, width: e.width, height: e.height, rx: e.roundness ? 14 : 0, ...paint }));
      else if (e.type === 'ellipse') root.append(svg('ellipse', { cx: e.x + e.width / 2, cy: e.y + e.height / 2, rx: e.width / 2, ry: e.height / 2, ...paint }));
      else root.append(svg('text', { x: e.x, y: e.y + e.fontSize * 0.95, 'font-size': e.fontSize, 'font-family': FAMILY[FONT_OF[e.fontFamily]], fill: e.strokeColor, 'xml:space': 'preserve' }, e.text));
    }
    for (const t of root.querySelectorAll('text')) t.style.whiteSpace = 'pre';
    $('preview').replaceChildren(root);
  }

  let turn = 0;
  async function update() {
    const mine = ++turn;
    const m = mode();
    document.body.dataset.mode = m;
    elements = null;
    $('copy').disabled = $('download').disabled = true;
    $('status').className = '';
    const source = $(m).value.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!source.trim()) { $('preview').replaceChildren(); $('status').textContent = ''; return; }
    const font = m === 'code' ? 'code' : $('font').value;
    // Positions are only right once the font has arrived.
    await document.fonts.load(`20px ${FAMILY[font]}`, source + $('title').value + 'm0123456789').catch(() => {});
    if (mine !== turn) return;
    const shared = { fontSize: Number($('size').value), roughness: Number($('rough').value), measure: measure(font) };
    try {
      if (m === 'code') {
        const lang = $('lang').value === 'auto' ? H.detect(source) : $('lang').value;
        const lines = H.tokenize(source, lang);
        elements = S.code(lines, { ...shared, theme: $('theme').value, numbers: $('numbers').checked, frame: $('frame').checked, title: $('title').value.trim(), marked: $('marked').value });
        $('status').textContent = `${NAMES[lang]}, ${lines.length} lines.`;
      } else {
        elements = S.prose(M.parse(source), { ...shared, font, markers: M.MARKERS, colors: M.COLORS });
        $('status').textContent = '';
      }
      draw();
      $('copy').disabled = $('download').disabled = false;
    } catch (e) {
      $('preview').replaceChildren();
      $('status').className = 'error';
      $('status').textContent = e.message;
    }
  }

  async function copy(button) {
    const label = button.textContent;
    try { await navigator.clipboard.writeText(S.clipboard(elements)); button.textContent = 'Copied'; } catch { button.textContent = 'Copy blocked by the browser'; }
    setTimeout(() => (button.textContent = label), 1800);
  }

  /* Wrap the selected words, line by line, so that a selection over two lines still works. */
  function pen(open, close) {
    const box = $('words');
    const { selectionStart: a, selectionEnd: b } = box;
    if (a === b) { box.focus(); return; }
    const wrapped = box.value.slice(a, b).split('\n').map((line) => line.replace(/^(\s*)(.*?)(\s*)$/, (all, l, core, r) => (core ? l + open + core + close + r : all))).join('\n');
    box.setRangeText(wrapped, a, b, 'select');
    box.focus();
    update();
  }

  for (const name of H.LANGS) $('lang').append(new Option(NAMES[name], name));
  for (const [kind, table] of [['marker', M.MARKERS], ['colour', M.COLORS]]) {
    for (const [name, value] of Object.entries(table)) {
      if (name === 'grey') continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.kind = kind;
      button.textContent = kind === 'marker' ? `${name} marker` : `${name} text`;
      // Set from script, which the content security policy allows.
      if (kind === 'marker') button.style.background = value; else button.style.color = value;
      button.addEventListener('click', () => (kind === 'marker' ? pen(name === 'yellow' ? '==' : `==${name}:`, '==') : pen(`{${name}:`, '}')));
      $('pens').append(button);
    }
  }
  $('code').addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.shiftKey || !e.target.value) return;
    e.preventDefault();
    e.target.setRangeText('\t', e.target.selectionStart, e.target.selectionEnd, 'end');
    update();
  });
  for (const id of ['code', 'words', 'marked', 'title']) $(id).addEventListener('input', update);
  for (const id of ['mode', 'lang', 'theme', 'numbers', 'frame', 'font', 'size', 'rough']) $(id).addEventListener('change', update);
  $('copy').addEventListener('click', (e) => copy(e.target));
  $('download').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([S.file(elements)], { type: 'application/json' }));
    a.download = 'drawing.excalidraw';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('example').addEventListener('click', () => { $(mode()).value = EXAMPLE[mode()]; update(); });

  // #example and #words open with something to look at.
  const hash = location.hash.slice(1);
  if (hash === 'words') { document.querySelector('input[value="words"]').checked = true; $('words').value = EXAMPLE.words; }
  if (hash === 'example') $('code').value = EXAMPLE.code;
  update();
})();
