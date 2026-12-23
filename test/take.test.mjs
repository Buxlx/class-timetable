// The clock-alarm list, read straight out of public/index.html.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const a = src.indexOf('/* tk:pure begin */'), b = src.indexOf('/* tk:pure end */');
assert.ok(a > 0 && b > a, 'pure block found');
const { tkAlarms } = new Function(src.slice(a, b) + '; return { tkAlarms: tkAlarms };')();

const cls = (id, days, start) => ({ id, title: id, days, start });

test('the alarm rings lead minutes before class', () => {
  const [row] = tkAlarms([cls('a', [1, 3], '08:00')], 15);
  assert.equal(row.time, '07:45');
  assert.deepEqual(row.days, [1, 3]);
});
test('past midnight it moves to the day before', () => {
  assert.deepEqual(tkAlarms([cls('a', [1], '00:10')], 30)[0].days, [0]);
  assert.equal(tkAlarms([cls('a', [1], '00:10')], 30)[0].time, '23:40');
  assert.deepEqual(tkAlarms([cls('a', [0, 1], '00:00')], 5)[0].days, [6, 0]);   // Sunday and Saturday, Saturday first
});
test('rows run Monday first, then by time; classes with no day are left out', () => {
  const rows = tkAlarms([cls('sun', [0], '09:00'), cls('late', [1], '14:00'), cls('early', [1], '08:00'), cls('none', [], '10:00')], 0);
  assert.deepEqual(rows.map(r => r.id), ['early', 'late', 'sun']);
});
