import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { qr, pack, unpack } from '../site/qr.js';
const LINES = ['I am allergic to penicillin.', 'I stopped taking the blue pills last week.', 'I do not want the surgery.', 'I need to eat something first because I have diabetes.'], url = 'https://example.com/app#take=' + pack(LINES);
const print = (m) => createHash('sha256').update(m.map((r) => r.map(Number).join('')).join('\n')).digest('hex').slice(0, 16);

test('a code is the one that OpenCV read back word for word', () => { const m = qr(url); assert.equal(m.length, 57); assert.equal(print(m), 'bf1d70fd3a6cd1e6'); });
test('every size has its three corner marks and its timing lines', () => {
  for (const n of [1, 17, 60, 200, 400, 700, 1000, 1273]) { const m = qr('x'.repeat(n)), s = m.length; assert.equal((s - 17) % 4, 0); for (const [x, y] of [[0, 0], [s - 7, 0], [0, s - 7]]) for (let i = 0; i < 7; i++) assert.ok(m[y][x + i] && m[y + 6][x + i] && m[y + i][x] && m[y + i][x + 6]); for (let i = 8; i < s - 8; i++) { assert.equal(m[6][i], i % 2 === 0); assert.equal(m[i][6], i % 2 === 0); } }
});
test('more than fits gives nothing, not a broken code', () => { assert.equal(qr('x'.repeat(1274)), null); });
test('lines come out as they went in, also with curly quotes and accents', () => { const l = [...LINES, 'I’m seeing Dr. Peña at 9:30.']; assert.deepEqual(unpack(pack(l)), l); assert.match(pack(l), /^[\w-]+$/); });
test('a damaged address gives no lines', () => { assert.deepEqual(unpack('a'), []); assert.deepEqual(unpack('____'), []); });
