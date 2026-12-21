// The pure parts of Share: links, validation, free-time maths and calendar files.
// They are read straight out of public/index.html, between the "sh:pure" markers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const a = src.indexOf('/* sh:pure begin */'), b = src.indexOf('/* sh:pure end */');
assert.ok(a > 0 && b > a, 'pure block found');
const X = new Function(src.slice(a, b) +
  '; return { shB64e: shB64e, shB64d: shB64d, shPack: shPack, shEncode: shEncode, shDecode: shDecode, shClean: shClean, shFree: shFree, shIcs: shIcs, shNextDate: shNextDate, shDur: shDur, shMin: shMin, shHM: shHM, shText: shText };')();
const { shB64e, shB64d, shPack, shEncode, shDecode, shClean, shFree, shIcs, shNextDate, shDur, shMin, shHM } = X;

const STREAMS = { CompressionStream, DecompressionStream };
const SAMPLE = [
  { title: 'STAT 111', days: [1, 3], start: '08:00', end: '09:30', venue: 'NNB 201', address: 'University of Ghana, Legon', notes: 'Bring a calculator', color: 0 },
  { title: 'CSCD 201', days: [1], start: '11:00', end: '12:30', venue: 'Computer Science Lab', address: '', notes: '', color: 1 },
  { title: 'ECON 105', days: [2, 4], start: '10:30', end: '12:00', venue: 'Economics Hall', address: '', notes: '', color: 2 },
  { title: 'BIOL 121', days: [5, 0], start: '13:00', end: '14:30', venue: '', address: '', notes: '', color: 3 }
];
const link = (obj, deps) => shEncode(obj, deps || {});
const bad = async (s, why, deps) => { const r = await shDecode(s, deps || STREAMS); assert.equal(r.ok, false, 'should refuse: ' + String(s).slice(0, 40)); assert.equal(r.why, why); };
const rawLink = (o) => 'v1.' + shB64e(new TextEncoder().encode(JSON.stringify(o)));
const okRow = () => ['STAT 111', 10, 480, 570, 'NNB 201', '', 0];

test('base64url round trips every length', () => {
  for (let n = 0; n < 40; n++) {
    const bytes = new Uint8Array(n).map((_, i) => (i * 37 + n * 11) & 255);
    assert.deepEqual(Array.from(shB64d(shB64e(bytes))), Array.from(bytes), 'length ' + n);
  }
  assert.equal(shB64d('a'), null); assert.equal(shB64d('ab$d'), null);
});
test('a timetable round trips with compression', async () => {
  const s = await link(shPack(SAMPLE, 'Ama', false), STREAMS);
  const r = await shDecode(s, STREAMS);
  assert.ok(r.ok); assert.equal(r.name, 'Ama'); assert.equal(r.classes.length, 4);
  assert.deepEqual(r.classes.map((c) => [c.title, c.days, c.start, c.end, c.venue, c.color]), [
    ['STAT 111', [1, 3], '08:00', '09:30', 'NNB 201', 0], ['CSCD 201', [1], '11:00', '12:30', 'Computer Science Lab', 1],
    ['ECON 105', [2, 4], '10:30', '12:00', 'Economics Hall', 2], ['BIOL 121', [5, 0], '13:00', '14:30', '', 3]]);
});
test('and without compression, as a v1 link', async () => {
  const s = await link(shPack(SAMPLE, 'Ama', false), {});
  assert.ok(s.startsWith('v1.'));
  assert.equal((await shDecode(s, {})).classes.length, 4);
});
test('compression is used when it makes the link shorter', async () => {
  const many = []; for (let i = 0; i < 12; i++) many.push(Object.assign({}, SAMPLE[i % 4], { title: 'COURSE ' + (100 + i) }));
  const z = await link(shPack(many, 'Ama', false), STREAMS), v = await link(shPack(many, 'Ama', false), {});
  assert.ok(z.startsWith('z1.') && z.length < v.length, z.length + ' vs ' + v.length);
});
test('a compressed link cannot be opened without the decompressor', async () => {
  const many = []; for (let i = 0; i < 12; i++) many.push(Object.assign({}, SAMPLE[i % 4]));
  await bad(await link(shPack(many, '', false), STREAMS), 'nostream', {});
});
test('notes stay home unless asked for, and are cut at 200', async () => {
  assert.equal((await shDecode(await link(shPack(SAMPLE, '', false), {}), {})).classes[0].notes, '');
  assert.equal((await shDecode(await link(shPack(SAMPLE, '', true), {}), {})).classes[0].notes, 'Bring a calculator');
  const long = [Object.assign({}, SAMPLE[0], { notes: 'n'.repeat(500) })];
  assert.equal((await shDecode(await link(shPack(long, '', true), {}), {})).classes[0].notes.length, 200);
});
test('names and titles are cut, cleaned and left as text', async () => {
  const wild = [Object.assign({}, SAMPLE[0], { title: 'A\u0000B\u202eC' + 'x'.repeat(100), venue: 'v'.repeat(200), address: 'a'.repeat(300) })];
  const r = await shDecode(await link(shPack(wild, '<b>Kofi</b>\u0007 ' + 'n'.repeat(60), false), {}), {});
  assert.ok(r.ok);
  assert.ok(r.classes[0].title.startsWith('A B C') && r.classes[0].title.length === 60);
  assert.equal(r.classes[0].venue.length, 80); assert.equal(r.classes[0].address.length, 100);
  assert.ok(r.name.startsWith('<b>Kofi</b> ') && r.name.length === 40, r.name);
});
test('Sunday sorts last', async () => {
  const r = await shDecode(await link(shPack([Object.assign({}, SAMPLE[3], { days: [0, 5, 1] })], '', false), {}), {});
  assert.deepEqual(r.classes[0].days, [1, 5, 0]);
});

const invalid = [
  ['a newer version', { v: 2, c: [okRow()] }, 'new'], ['version 0', { v: 0, c: [okRow()] }, 'damaged'], ['no version', { c: [okRow()] }, 'damaged'],
  ['an array instead of an object', [1, 2], 'damaged'], ['null', null, 'damaged'], ['classes missing', { v: 1 }, 'damaged'],
  ['classes not a list', { v: 1, c: 'x' }, 'damaged'], ['no classes', { v: 1, c: [] }, 'nothing'],
  ['41 classes', { v: 1, c: Array.from({ length: 41 }, okRow) }, 'big'],
  ['a class that is not a list', { v: 1, c: ['x'] }, 'damaged'],
  ['a class that is too short', { v: 1, c: [okRow().slice(0, 6)] }, 'damaged'],
  ['a class that is too long', { v: 1, c: [okRow().concat(['n', 'extra'])] }, 'damaged'],
  ['no days', { v: 1, c: [['A', 0, 480, 570, '', '', 0]] }, 'damaged'], ['day bits too big', { v: 1, c: [['A', 128, 480, 570, '', '', 0]] }, 'damaged'],
  ['day bits not whole', { v: 1, c: [['A', 1.5, 480, 570, '', '', 0]] }, 'damaged'], ['day bits as text', { v: 1, c: [['A', '3', 480, 570, '', '', 0]] }, 'damaged'],
  ['ends before it starts', { v: 1, c: [['A', 2, 570, 480, '', '', 0]] }, 'damaged'], ['zero length', { v: 1, c: [['A', 2, 480, 480, '', '', 0]] }, 'damaged'],
  ['negative start', { v: 1, c: [['A', 2, -5, 480, '', '', 0]] }, 'damaged'], ['ends after midnight', { v: 1, c: [['A', 2, 480, 1440, '', '', 0]] }, 'damaged'],
  ['colour 6', { v: 1, c: [['A', 2, 480, 570, '', '', 6]] }, 'damaged'], ['colour -1', { v: 1, c: [['A', 2, 480, 570, '', '', -1]] }, 'damaged'],
  ['title not text', { v: 1, c: [[5, 2, 480, 570, '', '', 0]] }, 'damaged'], ['title blank after cleaning', { v: 1, c: [['\u0000\u0001 ', 2, 480, 570, '', '', 0]] }, 'damaged'],
  ['venue not text', { v: 1, c: [['A', 2, 480, 570, 7, '', 0]] }, 'damaged'], ['notes not text', { v: 1, c: [['A', 2, 480, 570, '', '', 0, 9]] }, 'damaged'],
  ['a time that is a string', { v: 1, c: [['A', 2, '08:00', 570, '', '', 0]] }, 'damaged']
];
for (const [name, obj, why] of invalid) test('refuses ' + name, async () => bad(rawLink(obj), why, {}));

test('refuses things that are not links', async () => {
  await bad('', 'empty'); await bad('   ', 'empty'); await bad(undefined, 'empty');
  await bad('hello', 'damaged'); await bad('v1.@@@@', 'damaged'); await bad('v1.abcde', 'damaged'); await bad('v1.', 'damaged');
  await bad('v2.abcd', 'new'); await bad('z9.abcd', 'new'); await bad('v1.' + 'A'.repeat(8190), 'big'); await bad('v1.abcd\nefgh', 'damaged');
});
test('a link that was cut short is damaged, not a crash', async () => {
  const good = await link(shPack(SAMPLE, 'Ama', false), STREAMS);
  for (const n of [4, 10, good.length - 5, good.length - 1]) await bad(good.slice(0, n), 'damaged');
  assert.ok((await shDecode('  ' + good + ' \n', STREAMS)).ok, 'whitespace around a good link is fine');
});
test('text that is not JSON, or not UTF-8, is damaged', async () => {
  await bad('v1.' + shB64e(new TextEncoder().encode('not json')), 'damaged', {});
  await bad('v1.' + shB64e(new Uint8Array([0xff, 0xfe, 0xfd, 0xfc])), 'damaged', {});
});
test('a zip bomb is refused fast, and never fully unpacked', async () => {
  const cs = new CompressionStream('deflate-raw');
  const w = cs.writable.getWriter(); w.write(new Uint8Array(5 * 1024 * 1024)); w.close();
  const out = []; const rd = cs.readable.getReader();
  for (;;) { const r = await rd.read(); if (r.done) break; out.push(...r.value); }
  const s = 'z1.' + shB64e(new Uint8Array(out));
  assert.ok(s.length < 8192, 'the bomb fits in a link (' + s.length + ')');
  const t0 = Date.now();
  await bad(s, 'big');
  assert.ok(Date.now() - t0 < 1500, 'took ' + (Date.now() - t0) + 'ms');
});
test('a deflate stream of rubbish is damaged', async () => {
  await bad('z1.' + shB64e(new Uint8Array(300).map((_, i) => (i * 91 + 7) & 255)), 'damaged');
});

/* ---------- free time ---------- */
const cls = (days, start, end) => ({ days, start, end });
const W = { from: 450, to: 1170, min: 60, days: [1] };
const blocks = (people, o) => shFree(people, Object.assign({}, W, o || {}))[0].blocks.map((x) => shHM(x.s) + '-' + shHM(x.e));
test('free time: one person, gaps shorter than the minimum are left out', () => {
  assert.deepEqual(blocks([[cls([1], '08:00', '09:30'), cls([1], '11:00', '12:30')]]), ['09:30-11:00', '12:30-19:30']);
  assert.deepEqual(blocks([[cls([1], '08:00', '09:30'), cls([1], '11:00', '12:30')]], { min: 30 }), ['07:30-08:00', '09:30-11:00', '12:30-19:30']);
  assert.deepEqual(blocks([[cls([1], '08:00', '09:30'), cls([1], '11:00', '12:30')]], { min: 90 }), ['09:30-11:00', '12:30-19:30']);
});
test('free time: back to back classes leave no gap', () => {
  assert.deepEqual(blocks([[cls([1], '08:00', '09:30'), cls([1], '09:30', '11:00')]], { min: 15 }), ['07:30-08:00', '11:00-19:30']);
});
test('free time: overlapping classes are one busy stretch', () => {
  assert.deepEqual(blocks([[cls([1], '08:00', '10:00'), cls([1], '09:00', '09:30')]]), ['10:00-19:30']);
  assert.deepEqual(blocks([[cls([1], '08:00', '12:00'), cls([1], '09:00', '10:00')]]), ['12:00-19:30']);
});
test('free time: two people, the busy times add up', () => {
  assert.deepEqual(blocks([[cls([1], '08:00', '09:30')], [cls([1], '09:00', '11:00'), cls([1], '14:00', '15:00')]]), ['11:00-14:00', '15:00-19:30']);
});
test('free time: nobody at all means everything is free', () => { assert.deepEqual(blocks([]), ['07:30-19:30']); assert.deepEqual(blocks([[]]), ['07:30-19:30']); });
test('free time: a class that fills the day leaves nothing', () => { assert.deepEqual(blocks([[cls([1], '07:00', '20:00')]]), []); });
test('free time: the window edges are respected', () => {
  assert.deepEqual(blocks([[cls([1], '07:30', '08:30')]]), ['08:30-19:30']);
  assert.deepEqual(blocks([[cls([1], '07:00', '08:00')]]), ['08:00-19:30']);
  assert.deepEqual(blocks([[cls([1], '19:00', '21:00')]]), ['07:30-19:00']);
  assert.deepEqual(blocks([[cls([1], '06:00', '07:30'), cls([1], '19:30', '21:00')]]), ['07:30-19:30']);
});
test('free time: other days do not matter, and weekends work', () => {
  assert.deepEqual(blocks([[cls([3], '08:00', '17:00')]]), ['07:30-19:30']);
  const r = shFree([[cls([0], '10:00', '12:00')]], { from: 450, to: 1170, min: 60, days: [6, 0] });
  assert.deepEqual(r.map((d) => [d.day, d.blocks.length]), [[6, 1], [0, 2]]);
});
test('free time: every day is reported, in the order asked', () => {
  assert.deepEqual(shFree([], { from: 480, to: 600, min: 30, days: [5, 1, 0] }).map((d) => d.day), [5, 1, 0]);
});
test('shDur and clocks', () => {
  assert.deepEqual([shDur(90), shDur(60), shDur(45), shDur(0), shDur(150)], ['1h 30m', '1h', '45m', '0m', '2h 30m']);
  assert.deepEqual([shMin('08:30'), shHM(510), shHM(570), shHM(60), shHM(0), shHM(1380)], [510, '08:30', '09:30', '01:00', '00:00', '23:00']);
});

/* ---------- study blocks ---------- */
test('the next date for a weekday never lands in the past', () => {
  const mon7 = new Date(2026, 11, 21, 7, 0);   // Monday 21 Dec 2026, 07:00
  const d = (x) => x && [x.getDate(), x.getMonth(), x.getHours(), x.getMinutes()].join('-');
  assert.equal(d(shNextDate(mon7, 1, '08:00')), '21-11-8-0');
  assert.equal(d(shNextDate(mon7, 1, '06:00')), '28-11-6-0');
  assert.equal(d(shNextDate(mon7, 5, '14:00')), '25-11-14-0');
  assert.equal(d(shNextDate(mon7, 0, '10:00')), '27-11-10-0');
});
const BLOCK = { uid: 'study-1@class-timetable', stamp: '20261221T070000Z', date: '20261221', start: '09:30', end: '11:00', day: 1, until: '20270430', lead: 30, title: 'Study block', notes: 'Time when everyone you picked is free.' };
test('a study block is a proper calendar file', () => {
  const t = shIcs(BLOCK), lines = t.split('\r\n');
  assert.ok(t.startsWith('BEGIN:VCALENDAR\r\n') && t.endsWith('END:VCALENDAR\r\n'));
  assert.equal(t.replace(/\r\n/g, '').indexOf('\n'), -1, 'only CRLF line ends');
  for (const want of ['DTSTART:20261221T093000', 'DTEND:20261221T110000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270430T235959', 'TRIGGER:-PT30M', 'SUMMARY:Study block', 'UID:study-1@class-timetable']) assert.ok(lines.indexOf(want) >= 0, want);
  assert.equal(lines.filter((l) => l === 'BEGIN:VEVENT').length, 1);
});
test('no repeat means no RRULE, and no lead means no alarm', () => {
  const t = shIcs(Object.assign({}, BLOCK, { until: '', lead: 0 }));
  assert.ok(t.indexOf('RRULE') < 0 && t.indexOf('VALARM') < 0);
});
test('calendar text is escaped and long lines are folded', () => {
  const t = shIcs(Object.assign({}, BLOCK, { title: 'Study, read; "revise" \\ now', notes: 'x'.repeat(200) }));
  assert.ok(t.indexOf('SUMMARY:Study\\, read\\; "revise" \\\\ now') >= 0);
  for (const l of t.split('\r\n')) assert.ok(l.length <= 75, 'line too long: ' + l.length);
  assert.equal(t.split('\r\n').filter((l) => l.startsWith(' ')).length > 0, true);
  assert.ok(t.replace(/\r\n /g, '').indexOf('DESCRIPTION:' + 'x'.repeat(200)) >= 0, 'unfolds back to the original');
});
test('every weekday maps to its calendar code', () => {
  ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].forEach((c, i) => assert.ok(shIcs(Object.assign({}, BLOCK, { day: i })).indexOf('BYDAY=' + c + ';') >= 0));
});
test('shClean can be used on its own', () => { assert.equal(shClean({ v: 1, c: [okRow()] }).ok, true); });
