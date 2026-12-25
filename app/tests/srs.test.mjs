import test from 'node:test';
import assert from 'node:assert/strict';
import { initSrs, newCard, grade, isDue, isLearned, markKnown, recallNow } from '../src/engine/srs.ts';
import { DAY, dayKey, dayStart, streak, addDays } from '../src/engine/day.ts';

const T0 = new Date(2026, 11, 26, 19, 0).getTime();
await initSrs();

test('új szó: másnap jön, két külön nap után kimondásra vált, három után megtanult', () => {
  let c = newCard('x', 'i', 'u01', T0), now = T0;
  c = grade(c, 3, { now, courseDay: 0 });
  assert.equal(dayKey(c.due), addDays(dayKey(T0), 1)); assert.equal(c.st, 'r');
  now = c.due + 36e5; assert.ok(isDue(c, now));
  c = grade(c, 3, { now, courseDay: 1 });
  assert.equal(c.st, 'p'); assert.equal(c.ok, 0);
  const gaps = [];
  for (let i = 0; i < 6; i++) { now = c.due + 36e5; const before = now; c = grade(c, 3, { now, courseDay: 2 + i }); gaps.push(Math.round((c.due - before) / DAY)); }
  assert.ok(isLearned(c)); assert.ok(gaps.every((g, i) => i === 0 || g >= gaps[i - 1] * 0.8), gaps.join());
  assert.ok(gaps.at(-1) <= 95, gaps.join());
});
test('hiba: aznap vissza, javítás után holnap', () => {
  let c = newCard('y', 'i', 'u01', T0); c = grade(c, 3, { now: T0 });
  let now = c.due + 36e5; c = grade(c, 1, { now });
  assert.ok(isDue(c, now)); assert.equal(c.lap, 1);
  c = grade(c, 3, { now: now + 6e4 });
  assert.ok(!isDue(c, now + 6e4)); assert.equal(dayKey(c.due), addDays(dayKey(now), 1));
});
test('segítséggel nem lép fokozatot', () => {
  let c = newCard('z', 'i', 'u01', T0);
  for (let i = 0, now = T0; i < 4; i++) { c = grade(c, 2, { now, helped: true }); now = c.due + 36e5; }
  assert.equal(c.st, 'r');
});
test('már tudom, felidézési esély', () => {
  const c = markKnown(newCard('w', 'i', 'u01', T0), 5, T0);
  assert.equal(c.st, 'p'); assert.ok(c.due > T0 + 6 * DAY);
  assert.ok(recallNow(c, T0 + DAY) > 0.8);
});
test('sorozat pihenőnappal', () => {
  const t = '2026-12-31', set = new Set(['2026-12-31', '2026-12-30', '2026-12-28', '2026-12-27', '2026-12-26']);
  assert.deepEqual(streak((k) => set.has(k), t), { n: 5, today: true, rest: ['2026-12-29'] });
  assert.equal(streak((k) => k === '2026-12-28', t).n, 0);
  assert.equal(streak(() => false, t).n, 0);
  assert.equal(dayKey(new Date(2026, 11, 26, 2).getTime()), '2026-12-25');
  assert.equal(new Date(dayStart(T0, 1)).getHours(), 4);
});
