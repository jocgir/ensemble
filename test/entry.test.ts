// The word being typed: the cursor, the gaps, erasing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyEntry, erase, firstGap, moveTo, typeLetter, type Entry } from '../shared/entry.ts';

const type = (e: Entry, s: string): Entry => [...s].reduce(typeLetter, e);

test('without moving the cursor: letters add up, a full word takes no more, erasing takes the last', () => {
  let e = type(emptyEntry(5), 'PLAGEX');
  assert.deepEqual(e, { letters: 'PLAGE', at: 5 });
  e = erase(erase(e));
  assert.deepEqual(e, { letters: 'PLA  ', at: 3 });
  assert.deepEqual(type(e, 'NS'), { letters: 'PLANS', at: 5 });
  assert.deepEqual(erase(emptyEntry(5)), emptyEntry(5));
});

test('a letter over another replaces it, and the cursor goes on to the next tile', () => {
  assert.deepEqual(typeLetter(moveTo(type(emptyEntry(5), 'PLAGE'), 1), 'H'), { letters: 'PHAGE', at: 2 });
});

test('letters placed first are kept when the gaps are filled', () => {
  let e = typeLetter(moveTo(emptyEntry(5), 2), 'A');
  e = typeLetter(moveTo(e, 4), 'E');
  assert.deepEqual(e, { letters: '  A E', at: 0 });
  assert.equal(firstGap(e), 0);
  e = type(e, 'PLG');
  assert.deepEqual(e, { letters: 'PLAGE', at: 5 });
  assert.equal(firstGap(e), -1);
});

test('erasing empties the cursor’s tile in place, then steps back', () => {
  let e = erase(moveTo(type(emptyEntry(5), 'PLAGE'), 2));
  assert.deepEqual(e, { letters: 'PL GE', at: 2 });
  e = erase(e);
  assert.deepEqual(e, { letters: 'P  GE', at: 1 });
});

test('the cursor stays within the word', () => {
  assert.equal(moveTo(emptyEntry(5), -1).at, 0);
  assert.equal(moveTo(emptyEntry(5), 9).at, 5);
});
