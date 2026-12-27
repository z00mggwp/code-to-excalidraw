'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { tokenize, detect } = require('../src/highlight.js');
const { parse } = require('../src/marks.js');
const { code, prose, lineSet, clipboard } = require('../src/scene.js');

const kinds = (src, lang) => tokenize(src, lang).flat().filter((t) => t.kind !== 'plain').map((t) => `${t.kind}:${t.text}`);
const texts = (els) => els.filter((e) => e.type === 'text');

test('highlighting: strings hide comment marks, comments hide quotes, calls and types', () => {
  assert.deepEqual(kinds('const u = "http://x"; // it\'s 1\nfoo(new Date(2));', 'javascript'),
    ['keyword:const', 'string:"http://x"', "comment:// it's 1", 'function:foo', 'keyword:new', 'function:Date', 'number:2']);
  assert.deepEqual(kinds('s = """a\n# b"""\nx = User', 'python'), ['string:"""a', 'string:# b"""', 'type:User']);
  assert.deepEqual(kinds('SELECT name FROM t -- all', 'sql'), ['keyword:SELECT', 'keyword:FROM', 'comment:-- all']);
  assert.deepEqual(kinds('{"a": "b", "n": 1}', 'json'), ['function:"a"', 'string:"b"', 'function:"n"', 'number:1']);
  assert.deepEqual(kinds('echo ${#a} # n', 'shell'), ['keyword:echo', 'comment:# n']);
  const src = 'a /* open\nstill */ b "unclosed\nnext';
  assert.equal(tokenize(src, 'javascript').map((l) => l.map((t) => t.text).join('')).join('\n'), src);
});

test('language guess', () => {
  assert.equal(detect('{"a":1}'), 'json');
  assert.equal(detect('def f(x):\n    return x'), 'python');
  assert.equal(detect('const a = () => 1;'), 'javascript');
  assert.equal(detect('package main\nfunc main() { x := 1 }'), 'go');
  assert.equal(detect('select * from users'), 'sql');
  assert.equal(detect('just a sentence'), 'text');
});

test('marks: markers, colours, and code that only looks like them', () => {
  assert.deepEqual(parse('a ==b c== d')[0], [{ text: 'a ', color: null, marker: null }, { text: 'b c', color: null, marker: 'yellow' }, { text: ' d', color: null, marker: null }]);
  assert.deepEqual(parse('==green:ok== {red:no}')[0].map((r) => [r.text, r.color, r.marker]), [['ok', null, 'green'], [' ', null, null], ['no', 'red', null]]);
  for (const plain of ['if a == b and c == d', 'x = {a: 1}', '{red:never closed', '==']) {
    assert.equal(parse(plain)[0].map((r) => r.text).join(''), plain);
    assert.ok(parse(plain)[0].every((r) => !r.color && !r.marker), plain);
  }
  assert.deepEqual(parse('==a== {blue:==b==}')[0].filter((r) => r.marker).map((r) => [r.text, r.color]), [['a', null], ['b', 'blue']]);
});

test('code drawing: runs sit on the column grid and stay inside the box', () => {
  const els = code(tokenize('if (a) {\n\treturn "x y"; // 東京\n}', 'javascript'), { numbers: true, title: 'a.js', marked: '2' });
  const box = els[0];
  const ret = texts(els).find((t) => t.text === 'return');
  const first = texts(els).find((t) => t.text === 'if');
  const ch = 12;
  assert.ok(Math.abs(ret.x - first.x - 4 * ch) < 1e-6);
  for (const t of texts(els)) assert.ok(t.x >= 0 && t.x + t.width <= box.width && t.y + t.height <= box.height, t.text);
  assert.ok(texts(els).some((t) => t.text === '"x y"'));
  assert.equal(new Set(els.map((e) => e.id)).size, els.length);
  assert.equal(JSON.parse(clipboard(els)).type, 'excalidraw/clipboard');
});

test('marked text drawing: one box per marked run, drawn under the words', () => {
  const els = prose(parse('one ==two== {red:three}'), { markers: { yellow: '#ff0' }, colors: { red: '#f00' } });
  assert.deepEqual(els.map((e) => e.type), ['rectangle', 'text', 'text', 'text']);
  assert.deepEqual(texts(els).map((t) => [t.text, t.strokeColor]), [['one', '#1e1e1e'], ['two', '#1e1e1e'], ['three', '#f00']]);
  assert.ok(els[0].x < els[2].x && els[0].x + els[0].width > els[2].x + els[2].width);
});

test('line list and size limit', () => {
  assert.deepEqual([...lineSet('2, 4-6, x, 9-')], [2, 4, 5, 6]);
  assert.throws(() => code(tokenize('a\n'.repeat(400), 'text')), /too long/);
});
