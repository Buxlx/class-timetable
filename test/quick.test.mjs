import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const a = src.indexOf('/* qk:pure begin */'), b = src.indexOf('/* qk:pure end */');
assert.ok(a > 0 && b > a, 'pure block found');
const { qkParseText, qkClash, qkSame } = new Function(src.slice(a, b) + '; return { qkParseText: qkParseText, qkClash: qkClash, qkSame: qkSame };')();

const one = (t) => { const r = qkParseText(t); return r.items.length === 1 && !r.bad.length ? r.items[0] : r; };
const pick = (c) => ({ title: c.title, days: c.days, start: c.start, end: c.end, venue: c.venue });
const ok = [
  ['the plain example', 'STAT 111 mon wed 8-9:30 NNB 201', 'STAT 111', [1, 3], '08:00', '09:30', 'NNB 201'],
  ['am/pm and a long room', 'CSCD 201 tue thu 10:30am-12pm Computer Science Lab', 'CSCD 201', [2, 4], '10:30', '12:00', 'Computer Science Lab'],
  ['afternoon bare hours', 'ECON 105 fri 1-2:30 Economics Hall', 'ECON 105', [5], '13:00', '14:30', 'Economics Hall'],
  ['24 hour clock', 'BIOL 121 Fri 13:00-14:30 Lab 3', 'BIOL 121', [5], '13:00', '14:30', 'Lab 3'],
  ['a word title', 'Anatomy lecture mon 7:30-9:20 Med School', 'Anatomy lecture', [1], '07:30', '09:20', 'Med School'],
  ['compact 4 digit time', 'PHYS 101 Wed 0800-0930 Room 5', 'PHYS 101', [3], '08:00', '09:30', 'Room 5'],
  ['day range with to', 'CHEM 110 mon to wed 9am to 11am Science Block', 'CHEM 110', [1, 2, 3], '09:00', '11:00', 'Science Block'],
  ['MWF letters, title after', 'MWF 9-10 Maths 101 Lecture Hall', 'MATHS 101', [1, 3, 5], '09:00', '10:00', 'Lecture Hall'],
  ['slash days', 'PSYC 101 T/Th 2-3:30pm Hall A', 'PSYC 101', [2, 4], '14:00', '15:30', 'Hall A'],
  ['tab table', 'STAT 111\tMon, Wed\t8:00-9:30\tNNB 201', 'STAT 111', [1, 3], '08:00', '09:30', 'NNB 201'],
  ['pipe table', '| STAT 111 | Mon Wed | 8-9:30 | NNB 201 |', 'STAT 111', [1, 3], '08:00', '09:30', 'NNB 201'],
  ['numbering', '1. STAT 111 mon 8-9:30', 'STAT 111', [1], '08:00', '09:30', ''],
  ['dash bullet', '- ECON 105 fri 1-2:30', 'ECON 105', [5], '13:00', '14:30', ''],
  ['dot bullet', '\u2022 BIOL 121 Fri 1-2:30 Lab', 'BIOL 121', [5], '13:00', '14:30', 'Lab'],
  ['weekdays', 'MATH 101 weekdays 9-10', 'MATH 101', [1, 2, 3, 4, 5], '09:00', '10:00', ''],
  ['daily evening', 'Gym daily 6-7pm', 'Gym', [1, 2, 3, 4, 5, 6, 0], '18:00', '19:00', ''],
  ['weekends', 'Gym weekends 8-9', 'Gym', [6, 0], '08:00', '09:00', ''],
  ['mon-fri', 'ENG 100 mon-fri 8-9', 'ENG 100', [1, 2, 3, 4, 5], '08:00', '09:00', ''],
  ['wraps round the week', 'ABC 123 fri-mon 8-9', 'ABC 123', [1, 5, 6, 0], '08:00', '09:00', ''],
  ['10-1', 'X 101 mon 10-1', 'X 101', [1], '10:00', '13:00', ''],
  ['12-2', 'X 101 mon 12-2', 'X 101', [1], '12:00', '14:00', ''],
  ['1-3', 'X 101 mon 1-3', 'X 101', [1], '13:00', '15:00', ''],
  ['9-12', 'X 101 mon 9-12', 'X 101', [1], '09:00', '12:00', ''],
  ['7-9pm', 'X 101 mon 7-9pm', 'X 101', [1], '19:00', '21:00', ''],
  ['11-1pm', 'X 101 mon 11-1pm', 'X 101', [1], '11:00', '13:00', ''],
  ['9am-12', 'X 101 mon 9am-12', 'X 101', [1], '09:00', '12:00', ''],
  ['8am-1', 'X 101 mon 8am-1', 'X 101', [1], '08:00', '13:00', ''],
  ['8:30-10:00', 'X 101 mon 8:30-10:00', 'X 101', [1], '08:30', '10:00', ''],
  ['13-15', 'X 101 mon 13-15', 'X 101', [1], '13:00', '15:00', ''],
  ['08:00-09:30', 'X 101 mon 08:00-09:30', 'X 101', [1], '08:00', '09:30', ''],
  ['6-8 is evening', 'X 101 mon 6-8', 'X 101', [1], '18:00', '20:00', ''],
  ['spaces round the dash', 'X 101 mon 10:30am - 12:30pm', 'X 101', [1], '10:30', '12:30', ''],
  ['dots as colons', 'X 101 mon 8.30-9.20', 'X 101', [1], '08:30', '09:20', ''],
  ['to between times', 'X 101 mon 8 to 9:30', 'X 101', [1], '08:00', '09:30', ''],
  ['start and duration', 'ANAT 101 tue 8am for 2 hours', 'ANAT 101', [2], '08:00', '10:00', ''],
  ['duration in brackets', 'CHEM 110 thu 2pm (3hrs) Lab', 'CHEM 110', [4], '14:00', '17:00', 'Lab'],
  ['decimal duration', 'X 101 mon 8 for 1.5h', 'X 101', [1], '08:00', '09:30', ''],
  ['en dash', 'STAT 111 mon wed 8\u20139:30', 'STAT 111', [1, 3], '08:00', '09:30', ''],
  ['code gets a space and capitals', 'econ105 fri 1-2:30', 'ECON 105', [5], '13:00', '14:30', ''],
  ['a day word inside another word', 'Monetary Policy Mon 8-9:30', 'Monetary Policy', [1], '08:00', '09:30', ''],
  ['at-sign venue', 'Anatomy @ Med School mon 8-10', 'Anatomy', [1], '08:00', '10:00', 'Med School'],
  ['venue label', 'STAT 111 mon 8-9:30 venue: NNB 201', 'STAT 111', [1], '08:00', '09:30', 'NNB 201'],
  ['at before the room', 'STAT 111 mon 8-9:30 at NNB 201', 'STAT 111', [1], '08:00', '09:30', 'NNB 201'],
  ['venue before the days', 'STAT 111 at NNB 201 mon 8-9:30', 'STAT 111', [1], '08:00', '09:30', 'NNB 201'],
  ['comma after the title', 'STAT 111, NNB 201, mon wed 8-9:30', 'STAT 111', [1, 3], '08:00', '09:30', 'NNB 201'],
  ['title last', 'mon wed 8-9:30 STAT 111 NNB 201', 'STAT 111', [1, 3], '08:00', '09:30', 'NNB 201'],
  ['plurals', 'STAT 111 mondays 8-9:30', 'STAT 111', [1], '08:00', '09:30', '']
];
for (const [name, input, title, days, start, end, venue] of ok) {
  test('parses: ' + name, () => assert.deepEqual(pick(one(input)), { title, days, start, end, venue }));
}

test('semicolons make several classes and the second one inherits', () => {
  const r = qkParseText('STAT 111 mon 8-9:30 NNB 201; wed 10-11');
  assert.equal(r.bad.length, 0);
  assert.deepEqual(r.items.map(pick), [
    { title: 'STAT 111', days: [1], start: '08:00', end: '09:30', venue: 'NNB 201' },
    { title: 'STAT 111', days: [3], start: '10:00', end: '11:00', venue: 'NNB 201' }
  ]);
});
test('a second segment with its own room keeps it', () => {
  const r = qkParseText('STAT 111 mon 8-9:30 NNB 201; wed 10-11 Lab 2');
  assert.equal(r.items[1].venue, 'Lab 2');
  assert.equal(r.items[1].title, 'STAT 111');
});
test('several lines, blank lines and a header row', () => {
  const r = qkParseText('Course\tDays\tTime\tVenue\n\nSTAT 111 mon 8-9:30\n\nECON 105 fri 1-2:30\n');
  assert.equal(r.items.length, 2); assert.equal(r.bad.length, 0);
  assert.deepEqual(r.items.map((c) => c.line), [3, 5]);
});

const bad = [
  ['no time', 'STAT 111 mon NNB 201', /time/],
  ['no day', 'STAT 111 8-9:30 NNB 201', /day/],
  ['nothing at all', 'hello world', /day or a time/],
  ['two times', 'STAT 111 mon 8-9:30 wed 10-11', /two times/],
  ['no name', 'mon 8-9:30', /course name/],
  ['impossible hour', 'X 101 mon 25:00-26:00', /look right/],
  ['too short', 'X 101 mon 8-8:05', /look right/],
  ['too long', 'X 101 mon 0800-2200', /8 hours/],
  ['a year is not a time', 'X 101 mon 2024-2025', /time/]
];
for (const [name, input, why] of bad) {
  test('explains: ' + name, () => {
    const r = qkParseText(input);
    assert.equal(r.items.length, 0, 'no item');
    assert.equal(r.bad.length, 1);
    assert.match(r.bad[0].why, why);
    assert.equal(r.bad[0].raw, input);
  });
}

test('clashes share a day and overlap in time', () => {
  const x = { days: [1, 3], start: '08:00', end: '09:30' };
  assert.deepEqual(qkClash(x, { days: [3, 5], start: '09:00', end: '10:00' }), [3]);
  assert.deepEqual(qkClash(x, { days: [3], start: '09:30', end: '10:00' }), []);
  assert.deepEqual(qkClash(x, { days: [2], start: '08:00', end: '09:30' }), []);
});
test('same class is found whatever the case', () => {
  const x = { title: 'Stat  111', days: [1], start: '08:00', end: '09:30' };
  assert.ok(qkSame(x, { title: 'STAT 111', days: [1, 3], start: '08:00', end: '09:30' }));
  assert.ok(!qkSame(x, { title: 'STAT 111', days: [3], start: '08:00', end: '09:30' }));
  assert.ok(!qkSame(x, { title: 'STAT 111', days: [1], start: '08:00', end: '10:00' }));
});

test('hostile input stays fast and bounded', () => {
  const cases = ['a'.repeat(5000), '1-'.repeat(2500), ' '.repeat(5000) + 'x', 'a' + ','.repeat(4990) + 'b', 'mon '.repeat(1250), ';a'.repeat(2500), '<img src=x onerror=alert(1)> mon 8-9', 'x\n'.repeat(500) + 'STAT 111 mon 8-9'];
  for (const c of cases) {
    const t0 = process.hrtime.bigint();
    const r = qkParseText(c);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(ms < 100, 'too slow: ' + ms.toFixed(1) + 'ms for ' + JSON.stringify(c.slice(0, 20)));
    assert.ok(r.items.length + r.bad.length <= 60, 'output is capped');
  }
});
test('the 60 item cap says so', () => {
  const r = qkParseText('STAT 111 mon 8-9\n'.repeat(100));
  assert.equal(r.items.length, 60); assert.ok(r.truncated);
});
test('long text is cut at 5000 characters', () => {
  assert.ok(qkParseText('STAT 111 mon 8-9\n'.repeat(400)).truncated);
});
test('markup in a title stays text (it is escaped later by the page)', () => {
  const r = qkParseText('<img src=x onerror=alert(1)> mon 8-9');
  assert.equal(r.items.length, 1);
  assert.ok(r.items[0].title.indexOf('<img') === 0);
});
