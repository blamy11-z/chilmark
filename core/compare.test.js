import test from 'node:test';
import assert from 'node:assert/strict';
import { numbers, numberDifference, decide, parse, sideDifference } from './compare.js';

test('spelled and written numbers are the same number', () => {
  assert.deepEqual(numbers('I worked forty-eight hours'), ['48']);
  assert.deepEqual(numbers('I worked 48 hours.'), ['48']);
  assert.equal(numberDifference('at nine', 'at 9'), null);
});
test('"one" as a pronoun is not a number', () => {
  assert.deepEqual(numbers('I was not the one driving. No one told me.'), []);
  assert.deepEqual(numbers('one pill at night'), ['1']);
});
test('swapped doses are caught without a model', () => {
  const r = decide('two pills in the morning and one at night', 'one pill in the morning and two at night', '{"differences":[]}');
  assert.equal(r.verdict, 'different');
  assert.equal(r.differences[0].by, 'rule');
});
test('a quote that is not in the transcript is dropped', () => {
  const r = decide('I am allergic to penicillin', 'I have a penicillin allergy', '{"differences":[{"kind":"changed","signed":"aspirin","voiced":"penicillin"}]}');
  assert.equal(r.verdict, 'same');
  assert.equal(r.dropped, 1);
});
test('a real quote is kept', () => {
  const r = decide('I am allergic to penicillin', 'I take penicillin', 'Sure: {"differences":[{"kind":"reversed","signed":"allergic to","voiced":"take"}]}');
  assert.equal(r.verdict, 'different');
});
test('empty transcripts and broken answers are "unknown", never "same"', () => {
  assert.equal(decide('', 'I take penicillin', '{"differences":[]}').verdict, 'unknown');
  assert.equal(decide('I fell', 'I fell', 'no json here').verdict, 'unknown');
  assert.equal(parse('{"differences": 3}'), null);
});
test('left and right are compared without a model', () => {
  const k = 'The pain is in my right knee.', d = (v, s = k) => sideDifference(s, v); for (const v of ['The pain is right in my knee.', 'My knee hurts.', 'My left knee hurts.', 'Both knees hurt.']) assert.ok(d(v), v);
  for (const v of ['My right knee hurts.', 'My knee hurts, the right one.', 'The pain in my knee is on the right.', 'It is the right-sided knee.']) assert.equal(d(v), null, v);
  assert.equal(d('I left my job.', 'I quit on Friday.'), null); assert.equal(d('I took the correct dose.', 'I took the right dose.'), null); assert.equal(d('I have no feeling in my left hand.', "I can't feel my left hand."), null); assert.equal(d('My left knee hurts.').kind, 'changed');
});
test('two answers in one, or a "but" after an empty list, is no clean answer', () => {
  const bad = '{"differences":[{"kind":"reversed","signed":"allergic to","voiced":"take"}]}', none = '{"differences":[]}', d = (raw) => decide('I am allergic to penicillin', 'I take penicillin', raw).verdict;
  assert.equal(d(`${bad} Corrected: ${none}`), 'unknown'); assert.equal(d(`${none} But the voicing drops the allergy.`), 'unknown'); assert.equal(d('```json\n' + bad + '\n```'), 'different'); assert.equal(d('{ "differences" : [] }'), 'same');
});
test('a quote that is a bare number is read as text, and any other thing is dropped', () => {
  const r = decide('I take 9 pills', 'I take pills', '{"differences":[{"kind":"left_out","signed":9,"voiced":""}]}'); assert.deepEqual([r.verdict, r.differences[0].signed], ['different', '9']);
  assert.equal(decide('I take 9 pills', 'I take pills', '{"differences":[{"kind":"left_out","signed":["9"],"voiced":{}}]}').dropped, 1);
});
