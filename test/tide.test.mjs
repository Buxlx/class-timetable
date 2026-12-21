// The pure parts of the "Now" screen, read straight out of public/index.html.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const a = src.indexOf('/* td:pure begin */'), b = src.indexOf('/* td:pure end */');
assert.ok(a > 0 && b > a, 'pure block found');
const { tdMerge, tdGauge, tdDur, tdGreet, tdLean } = new Function(src.slice(a, b) + '; return { tdMerge: tdMerge, tdGauge: tdGauge, tdDur: tdDur, tdGreet: tdGreet, tdLean: tdLean };')();

const at = (h, m = 0, d = 21) => new Date(2026, 11, d, h, m);
const s = (h1, m1, h2, m2) => ({ start: at(h1, m1), end: at(h2, m2) });
const DAY = [s(8, 0, 9, 30), s(11, 0, 12, 30)];          // 3 hours of class

test('the tank is full before the first class and empty after the last', () => {
  assert.deepEqual(tdGauge(DAY, at(7)), { total: 180, left: 180, frac: 1, state: 'before' });
  assert.deepEqual(tdGauge(DAY, at(13)), { total: 180, left: 0, frac: 0, state: 'done' });
});
test('it drains in class and holds between classes', () => {
  assert.deepEqual(tdGauge(DAY, at(8, 45)), { total: 180, left: 135, frac: 0.75, state: 'during' });
  assert.deepEqual(tdGauge(DAY, at(9, 30)), { total: 180, left: 90, frac: 0.5, state: 'between' });
  assert.equal(tdGauge(DAY, at(10, 59)).frac, 0.5);
  assert.equal(tdGauge(DAY, at(11)).state, 'during');
  assert.equal(tdGauge(DAY, at(12, 30)).state, 'done');
});
test('no classes means an empty tank', () => { assert.deepEqual(tdGauge([], at(9)), { total: 0, left: 0, frac: 0, state: 'none' }); });
test('overlapping classes count once', () => {
  assert.equal(tdGauge([s(8, 0, 10, 0), s(9, 0, 9, 30)], at(7)).total, 120);
  assert.equal(tdGauge([s(8, 0, 9, 0), s(8, 30, 10, 0), s(10, 0, 11, 0)], at(7)).total, 180);
  assert.equal(tdMerge([s(11, 0, 12, 0), s(8, 0, 9, 0)]).length, 2);
});
test('a class running past midnight stops at 23:59', () => {
  const g = tdGauge([{ start: at(23), end: at(1, 0, 22) }], at(22));
  assert.equal(g.total, 59);
});
test('durations read naturally and round up', () => {
  assert.deepEqual([tdDur(38), tdDur(60), tdDur(75), tdDur(0.2), tdDur(0), tdDur(-5), tdDur(190)], ['38 min', '1 h', '1 h 15 min', '1 min', '0 min', '0 min', '3 h 10 min']);
});
test('greetings follow the clock', () => {
  assert.deepEqual([0, 11, 12, 16, 17, 23].map((h) => tdGreet(h)[0]), ['Maakye', 'Maakye', 'Maaha', 'Maaha', 'Maadwo', 'Maadwo']);
});
test('the water leans against the tilt, within limits, in every orientation', () => {
  assert.equal(tdLean(0, 10, 0), -5);
  assert.equal(tdLean(0, 80, 0), -14);
  assert.equal(tdLean(0, -80, 0), 14);
  assert.equal(tdLean(10, 0, 90), -5);
  assert.equal(tdLean(10, 0, 270), 5);
  assert.equal(tdLean(0, 10, 180), 5);
  assert.equal(tdLean(null, 10, 0), null);
  assert.equal(tdLean(1, NaN, 0), null);
});
