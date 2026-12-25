import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSpeech, compareTyped, numUk, translit, syllables, digitsToWords, plain, form, az, outOf } from '../src/engine/text.ts';

test('beszéd: jó, részleges, rossz', () => {
  assert.equal(compareSpeech(['добрий день'], ['До́брий день!']).result, 'ok');
  assert.equal(compareSpeech(['мені будь ласка каву'], ['Мені́, будь ла́ска, ка́ву.']).result, 'ok');
  assert.equal(compareSpeech(['мені чай'], ['Мені́, будь ла́ска, ка́ву.'], ['ка́ву']).result, 'none');
  assert.equal(compareSpeech(['хочу каву'], ['Мені́, будь ла́ска, ка́ву.'], ['ка́ву']).result, 'ok');
  assert.equal(compareSpeech([], ['так']).result, 'none');
  const r = compareSpeech(['я бачу олена'], ['Я ба́чу Оле́ну.']);
  assert.deepEqual(r.words.map((w) => w.hit), [2, 2, 1]);
});
test('beszéd: kötőjeles szó', () => {
  assert.equal(compareSpeech(['який пароль від вай фаю'], ['Яки́й паро́ль від вай-фа́ю?']).result, 'ok');
  assert.equal(compareSpeech(['який пароль від вайфаю'], ['Яки́й паро́ль від вай-фа́ю?']).result, 'ok');
});
test('beszéd: számjegyek', () => {
  assert.equal(compareSpeech(['25 гривень'], ['два́дцять п’ять гри́вень']).result, 'ok');
  assert.equal(digitsToWords('1 250').trim(), 'тисяча двісті п’ятдесят');
});
test('gépelés: elütés és végződés', () => {
  assert.equal(compareTyped('добрий день', ['До́брий день!']).ok, true);
  assert.equal(compareTyped('дякую', ['Дя́кую']).ok, true);
  const e = compareTyped('я бачу кава', ['Я ба́чу ка́ву.']);
  assert.equal(e.ok, false); assert.equal(e.ending, true);
  const t = compareTyped('допоможіть менні', ['Допоможі́ть мені́!']);
  assert.equal(t.ok, true); assert.equal(t.typo, true);
  assert.equal(compareTyped('кіт', ['хліб']).ok, false);
});
test('számok', () => {
  assert.equal(plain(numUk(21, true)), 'двадцять одна');
  assert.equal(plain(numUk(342)), 'триста сорок два');
  assert.equal(plain(numUk(2500, true)), 'дві тисячі п’ятсот');
  assert.equal(form(21, 'a', 'b', 'c'), 'a'); assert.equal(form(12, 'a', 'b', 'c'), 'c'); assert.equal(form(33, 'a', 'b', 'c'), 'b');
});
test('átírás és szótagok', () => {
  assert.equal(translit('дя́кую'), 'gyÁkuju'); assert.equal(translit('день'), 'deny');
  assert.deepEqual(syllables('молоко́').map((s) => s.t), ['мо', 'ло', 'ко́']);
  assert.deepEqual(syllables('ма́ма').map((s) => s.stress), [true, false]);
  assert.deepEqual(syllables('до́брий').map((s) => s.t), ['до́', 'брий']);
});
test('magyar számtoldalékok', () => {
  assert.deepEqual([1, 2, 5, 15, 50, 52, 501].map(az), ['az', 'a', 'az', 'a', 'az', 'az', 'az']);
  assert.deepEqual([3, 4, 5, 7, 10, 20, 26, 40, 52].map(outOf), ['a 3-ból', 'a 4-ből', 'az 5-ből', 'a 7-ből', 'a 10-ből', 'a 20-ból', 'a 26-ból', 'a 40-ből', 'az 52-ből']);
});
