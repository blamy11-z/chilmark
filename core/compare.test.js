import test from 'node:test';
import assert from 'node:assert/strict';
import { numbers, numberDifference, decide, parse } from './compare.js';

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
