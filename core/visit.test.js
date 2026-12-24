import test from 'node:test';
import assert from 'node:assert/strict';
import { start, hear, notSaid, routed } from './visit.js';
const L = ['I am allergic to penicillin.', 'I do not want the surgery.', 'I take two pills in the morning.'];
const diff = (...differences) => JSON.stringify({ differences });

test('a faithful sentence ticks its line, the others keep waiting', () => {
  const s = hear(start(L), 'I have a penicillin allergy.', [0], { 0: diff() });
  assert.equal(s.lines[0].status, 'said');
  assert.deepEqual(notSaid(s), L.slice(1));
});
test('a wrong sentence marks the line, a correction clears it', () => {
  let s = hear(start(L), 'I am not sure about the surgery.', [1], { 1: diff({ kind: 'softened', signed: 'do not want', voiced: 'not sure about' }) });
  assert.equal(s.lines[1].status, 'different');
  s = hear(s, "Sorry, I don't want the surgery.", [1], { 1: diff() });
  assert.equal(s.lines[1].status, 'said');
});
test('small talk changes nothing but stays in the log', () => {
  const s = hear(start(L), 'Nice to meet you.', []);
  assert.equal(notSaid(s).length, 3);
  assert.equal(s.log.length, 1);
});
test('numbers are checked even if the model sees no difference', () => {
  assert.equal(hear(start(L), 'I take one pill in the morning.', [2], { 2: diff() }).lines[2].status, 'different');
});
test('a broken comparison never ticks a line', () => {
  assert.equal(notSaid(hear(start(L), 'I have a penicillin allergy.', [0], { 0: 'sorry' })).length, 3);
});
test('routing reads line numbers, drops ones that do not exist, and says when it could not read', () => {
  assert.deepEqual(routed(start(L), 'Sure: {"about":[2,2,9,"3"]}'), [1, 2]);
  assert.deepEqual(routed(start(L), '{"about":[]}'), []);
  assert.equal(routed(start(L), 'sorry'), null);
  assert.equal(hear(start(L), 'Hello', null).log[0].unread, true);
});
test('an answer that names only lines that do not exist is unreadable', () => { const st = start(['I fell.', 'It hurts.']); assert.deepEqual(routed(st, '{"about":[2]}'), [1]); for (const raw of ['{"about":[9]}', '{"about":["line 1"]}', '{"about":[0]}']) assert.equal(routed(st, raw), null, raw); });
