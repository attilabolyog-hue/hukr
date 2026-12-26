// Minden egység minden leckéjét összeállítja több véletlen maggal, és ellenőrzi a feladatok épségét.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chunks, easier, formIndex, grammarLesson, reviewEx, unitCheck, wordLesson } from '../src/engine/compose.ts';
import { compareSpeech, compareTyped, plain, spell, strict } from '../src/engine/text.ts';

const course = JSON.parse(readFileSync(new URL('../public/data/course.json', import.meta.url), 'utf8'));
for (const u of course.units) { u.items.forEach((i) => (i.unit = u.id)); u.patterns.forEach((p) => (p.unit = u.id)); u.drills.forEach((d) => (d.unit = u.id)); }
const forms = formIndex(course.units);
const rng = (s) => () => ((s = (s * 48271) % 2147483647) / 2147483647);
let key = 0;
const ctx = (seed, level, speak) => ({ units: course.units, level, speak, rnd: rng(seed * 7919 + 13), forms, nextKey: () => ++key });
const count = {};
function check(ex, where) {
  const at = `${where} ${ex.t}: ${ex.uk ?? ex.item?.uk ?? ex.drill?.ok ?? ''}`;
  count[ex.t] = (count[ex.t] ?? 0) + 1;
  assert.ok(ex.pack, at + ' nincs csomag');
  if (ex.t === 'choose') { assert.equal(new Set(ex.opts).size, 4, at + ' négy különböző válasz kell: ' + ex.opts); assert.ok(ex.opts.includes(ex.ans), at); }
  if (ex.t === 'fill') { assert.ok(ex.opts.some((o) => strict(o) === strict(ex.word)), at); assert.ok(ex.opts.length >= 3, at); assert.equal(new Set(ex.opts.map(strict)).size, ex.opts.length, at); }
  if (ex.t === 'gap') { assert.ok(ex.opts.includes(ex.drill.ok), at); assert.equal(new Set(ex.opts).size, ex.opts.length, at); }
  if (ex.t === 'build') { const need = plain(ex.uk).toLowerCase().replace(/[«»„”"]/g, '').split(/\s+/).map((w) => strict(w)).filter(Boolean); const have = ex.tiles.map(strict); for (const w of need) assert.ok(have.includes(w), `${at} hiányzó csempe: ${w}`); }
  if (ex.t === 'letters') { const have = [...ex.tiles]; assert.ok(!have.some((x) => /[.!?…,]/.test(x)), at + ' írásjel a betűk között'); for (const l of spell(ex.uk).replace(/ /g, '')) { const k = have.indexOf(l); assert.ok(k >= 0, `${at} hiányzó betű: ${l}`); have.splice(k, 1); } }
  if (ex.t === 'say' || ex.t === 'read') { const r = compareSpeech([plain(ex.accept[0]).toLowerCase().replace(/[.,!?…–—:;«»„”"]/g, '')], ex.accept); assert.equal(r.result, 'ok', `${at} a saját szövegét nem fogadja el`); assert.ok(ex.hu, at); }
  if (ex.t === 'type') assert.equal(compareTyped(plain(ex.accept[0]), ex.accept).ok, true, at);
  if (ex.t === 'pairs') { assert.equal(ex.items.length, 5, at); assert.equal(new Set(ex.items.map((x) => x[1])).size, 5, at + ' azonos magyar oldal: ' + ex.items.map((x) => x[1])); }
}
// SHARD=0/4: csak minden negyedik egység, hogy párhuzamosan is futhasson.
const [part, of] = (process.env.SHARD ?? '0/1').split('/').map(Number);
test('minden lecke összeáll', () => {
  let n = 0; const bad = [];
  const safe = (f) => { try { f(); } catch (e) { bad.push(e.message.split('\n')[0]); } };
  for (const u of course.units.filter((_, k) => k % of === part)) for (const level of ['easy', 'normal', 'hard']) for (const speak of [true, false]) for (let seed = 1; seed <= (level === 'normal' ? 2 : 1); seed++) {
    const c = ctx(seed, level, speak);
    chunks(u.items, 6).forEach((items, k) => { const l = wordLesson(u, items, [], c); assert.ok(l.length >= 14 && l.length <= 34, `${u.id} w${k + 1}: ${l.length} feladat`); for (const x of l) { safe(() => check(x, `${u.id} w${k + 1}`)); safe(() => check(easier(x, c, x.t === 'choose' ? items.find((i) => i.uk === x.uk) : undefined), `${u.id} w${k + 1} könnyebb`)); n++; } });
    for (const part of [1, 2]) for (const x of grammarLesson(u, part, c)) { safe(() => check(x, `${u.id} g${part}`)); n++; }
    const t = unitCheck(u, c); assert.equal(t.length, 15, `${u.id} próba: ${t.length}`); for (const x of t) { safe(() => check(x, `${u.id} próba`)); n++; }
    for (const i of u.items) for (const st of ['r', 'p']) { const x = reviewEx({ id: i.id, k: 'i', u: u.id, st, ok: seed - 1 }, c, { item: () => i, pattern: () => undefined, drill: () => undefined }); safe(() => check(x, `${u.id} ismétlés`)); n++; }
  }
  console.log(n, 'feladat', JSON.stringify(count));
  assert.deepEqual([...new Set(bad)], []);
});
