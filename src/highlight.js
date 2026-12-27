'use strict';
/* A small highlighter: comments, strings, numbers, keywords, names before "(" and capitalised names.
   It is meant for a snippet on a whiteboard, not for checking that code is correct. */
(function () {
  const words = (s) => new Set(s.split(' '));
  const C_LIKE = { line: ['//'], block: [['/*', '*/']], quotes: ['"', "'"] };
  const LANGS = {
    javascript: { ...C_LIKE, quotes: ['"', "'", '`'], keywords: words('as async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of private public readonly return static super switch this throw true try type typeof undefined var void while yield') },
    python: { line: ['#'], block: [], quotes: ['"""', "'''", '"', "'"], keywords: words('and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return self True try while with yield match case') },
    go: { ...C_LIKE, quotes: ['"', "'", '`'], keywords: words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false') },
    rust: { ...C_LIKE, quotes: ['"'], keywords: words('as async await break const continue crate else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while dyn') },
    java: { ...C_LIKE, keywords: words('abstract auto bool boolean break byte case catch char class const continue default do double else enum extends false final finally float for foreach if implements import int interface long namespace new null nullptr package private protected public return short signed sizeof static struct super switch template this throw throws true try typedef union unsigned using var virtual void volatile while') },
    sql: { line: ['--'], block: [['/*', '*/']], quotes: ["'", '"'], anyCase: true, keywords: words('add all alter and as asc begin between by case check column commit constraint create cross default delete desc distinct drop else end exists foreign from full group having in index inner insert into is join key left like limit not null offset on or order outer primary references returning right rollback select set table then union unique update values view when where with') },
    shell: { line: ['#'], block: [], quotes: ['"', "'"], keywords: words('case cd do done echo elif else esac exit export fi for function if in local read return set shift source sudo then until while') },
    yaml: { line: ['#'], block: [], quotes: ['"', "'"], keys: true, keywords: words('true false null yes no on off') },
    json: { line: ['//'], block: [], quotes: ['"'], keys: true, keywords: words('true false null') },
    text: { line: [], block: [], quotes: [], plain: true, keywords: new Set() },
  };

  function detect(code) {
    const t = code.trim();
    if (/^[[{]/.test(t)) { try { JSON.parse(t); return 'json'; } catch { /* not JSON */ } }
    const score = {
      python: [/^\s*def \w+\(.*\).*:\s*$/m, /^\s*(from \S+ )?import [\w, ]+$/m, /\bself\./, /^\s*(if|for|while|class|elif|else|with)\b[^{;]*:\s*$/m, /\bprint\(/],
      javascript: [/\b(const|let)\s+[\w{[]/, /=>/, /\bconsole\./, /\bfunction\b/, /\b(require\(|export |import .+ from )/],
      go: [/^package \w+/m, /\bfunc\b/, /:=/, /\bfmt\./],
      rust: [/\bfn \w+/, /\blet mut\b/, /\w+::\w+/, /println!/],
      java: [/\b(public|private) (static )?[\w<>]+ \w+/, /#include\b/, /\bSystem\.out\b/, /\bint main\b/, /\bstd::/],
      sql: [/\bselect\b[\s\S]+\bfrom\b/i, /\b(insert into|create table|delete from)\b/i, /\bupdate\b[\s\S]+\bset\b/i],
      shell: [/^#!.*\b(ba|z)?sh\b/m, /^\s*(\$ )?(sudo|apt|npm|git|cd|docker|curl|pip) /m, /\$\{?\w+\}?/, /^\s*(fi|done)$/m],
      yaml: [/^[\w.-]+:\s*$/m, /^\s*- [\w.-]+:\s/m, /^---\s*$/m],
    };
    let best = 'text', top = 0;
    for (const [lang, tests] of Object.entries(score)) {
      const n = tests.filter((re) => re.test(code)).length;
      if (n > top) { top = n; best = lang; }
    }
    return best;
  }

  /* code -> lines of [{ text, kind }]; kind is one of plain, keyword, string, number, comment, function, type */
  function tokenize(code, lang) {
    const L = LANGS[lang] ?? LANGS.text;
    const out = [];
    let i = 0;
    const push = (text, kind) => { out.push({ text, kind }); i += text.length; };
    const until = (end, from) => { const at = code.indexOf(end, from); return at < 0 ? code.length : at + end.length; };
    const sticky = (re) => { re.lastIndex = i; return re.exec(code)?.[0]; };
    while (i < code.length) {
      const block = L.block.find(([a]) => code.startsWith(a, i));
      if (block) { push(code.slice(i, until(block[1], i + block[0].length)), 'comment'); continue; }
      // In a shell, "#" only starts a comment after a space: ${#a} and $# are not comments.
      if (L.line.some((a) => code.startsWith(a, i)) && (lang !== 'shell' || i === 0 || /\s/.test(code[i - 1]))) {
        const end = code.indexOf('\n', i);
        push(code.slice(i, end < 0 ? code.length : end), 'comment');
        continue;
      }
      const q = L.quotes.find((a) => code.startsWith(a, i));
      if (q) {
        let j = i + q.length;
        const multi = q.length === 3 || q === '`';
        while (j < code.length && !code.startsWith(q, j) && (multi || code[j] !== '\n')) j += code[j] === '\\' ? 2 : 1;
        const text = code.slice(i, code.startsWith(q, j) ? j + q.length : Math.min(j, code.length));
        push(text, L.keys && /^\s*:/.test(code.slice(i + text.length, i + text.length + 80)) ? 'function' : 'string');
        continue;
      }
      if (L.plain) { push(sticky(/[^]+/y), 'plain'); continue; }
      const word = sticky(/[\p{L}_$][\p{L}\p{N}_$]*/uy);
      if (word) {
        const after = code.slice(i + word.length, i + word.length + 80);
        let kind = 'plain';
        if (L.keys && /^[\w.-]*:(\s|$)/.test(after) && /(^|\n)[ \t-]*$/.test(code.slice(Math.max(0, i - 80), i))) kind = 'function';
        else if (L.keywords.has(L.anyCase ? word.toLowerCase() : word)) kind = 'keyword';
        else if (L.keys) kind = 'plain';
        else if (/^\s*\(/.test(after)) kind = 'function';
        else if (/^\p{Lu}[\p{L}\p{N}_]*\p{Ll}/u.test(word) && lang !== 'shell') kind = 'type';
        push(word, kind);
        continue;
      }
      const number = sticky(/\d[\d_]*(\.\d+)?([eE][+-]?\d+)?[a-zA-Z]*/y);
      if (number) { push(number, 'number'); continue; }
      push(String.fromCodePoint(code.codePointAt(i)), 'plain');
    }
    const lines = [[]];
    for (const token of out) {
      token.text.split('\n').forEach((part, n) => {
        if (n) lines.push([]);
        const line = lines[lines.length - 1];
        if (!part) return;
        if (line.length && line[line.length - 1].kind === token.kind) line[line.length - 1].text += part;
        else line.push({ text: part, kind: token.kind });
      });
    }
    return lines;
  }

  const api = { tokenize, detect, LANGS: Object.keys(LANGS) };
  if (typeof module !== 'undefined') module.exports = api;
  else (globalThis.C2E ??= {}).highlight = api;
})();
