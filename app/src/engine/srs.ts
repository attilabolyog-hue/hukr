import { DefaultScheduler, Rating } from 'ts-fsrs';
import { DAY, dayKey, dayStart } from './day.ts';

export type Grade = 1 | 2 | 3 | 4;
export type Kind = 'i' | 'p' | 'd' | 'c'; // elem, minta, nyelvtani feladat, saját szó
/** Fokozat: r = értem, p = ki tudom mondani */
export type Stage = 'r' | 'p';
interface Mem { stability: number; stabilityFast: number; difficulty: number; state: number; scheduleStatus: string; dueAt: number; lastReviewAt: number | null; cardId: string; reps: number; lapses: number; scheduledDays: number; learningStep: number }
export interface Card {
  id: string; k: Kind; u: string; st: Stage; due: number; last: number;
  /** eltérő napokon elért sikerek ezen a fokozaton, segítség nélkül */
  ok: number; okDay: string; n: number; lap: number; re?: 1; add: number; m: Mem;
}
type Sched = Awaited<ReturnType<typeof DefaultScheduler>>;
let sched: Sched;
let retention = 0.9;

export async function initSrs(desired = 0.9, courseMode = true) {
  retention = desired;
  sched = await DefaultScheduler({
    version: 'FSRS-7', desiredRetention: retention, enableShortTerm: false, learningSteps: [], relearningSteps: [],
    enableFuzz: true, maximumInterval: courseMode ? 90 : 36500,
  } as Parameters<typeof DefaultScheduler>[0]);
}
const wake = (m: Mem) => ({ ...m, dueAt: new Date(m.dueAt), lastReviewAt: m.lastReviewAt ? new Date(m.lastReviewAt) : null });
const sleep = (c: any): Mem => ({ ...c, dueAt: +c.dueAt, lastReviewAt: c.lastReviewAt ? +c.lastReviewAt : null });
const fresh = (id: string, now: number): Mem => sleep({ ...sched.newCard({ now: new Date(now) }), cardId: id });

export function newCard(id: string, k: Kind, u: string, now = Date.now(), st: Stage = k === 'i' || k === 'c' ? 'r' : 'p'): Card {
  return { id, k, u, st, due: now, last: 0, ok: 0, okDay: '', n: 0, lap: 0, add: now, m: fresh(id, now) };
}
export interface GradeOpts {
  now?: number;
  /** segítséggel vagy késve: nem számít önálló sikernek */
  helped?: boolean;
  /** ennyi külön napi siker kell az r → p lépéshez */
  need?: number;
  /** a tanulás hányadik napja: az első hat hétben az első szünet egy nap */
  courseDay?: number;
}
/** Egy válasz. Naponta az első válasz számít az emlékezetmodellnek, a javítókör csak lezárja a kártyát. */
export function grade(c: Card, g: Grade, o: GradeOpts = {}): Card {
  const now = o.now ?? Date.now(), today = dayKey(now), tomorrow = dayStart(now, 1);
  const n: Card = { ...c, last: now, n: c.n + 1 };
  if (c.re && c.last && dayKey(c.last) === today) {
    // Aznapi javítókör: ha most sikerült, holnap jön újra.
    if (g > 1) { delete n.re; n.due = tomorrow; } else n.due = now;
    return n;
  }
  const r = sched.review({ card: wake(c.m) as never, grade: g as never, now: new Date(now) });
  n.m = sleep(r.card);
  if (g === 1) {
    n.lap = c.lap + (c.ok ? 1 : 0);
    n.ok = Math.max(0, c.ok - 1);
    n.re = 1; n.due = now;
    return n;
  }
  delete n.re;
  if (!o.helped && c.okDay !== today) { n.ok = c.ok + 1; n.okDay = today; }
  let days = Math.max(1, Math.round((n.m.dueAt - now) / DAY));
  if (c.m.reps === 0 && (o.courseDay ?? 0) < 42) days = 1;
  if (g === 2) days = Math.min(days, Math.max(1, Math.round((c.last ? (now - c.last) / DAY : 1) * 1.5)));
  if (c.st === 'r' && n.ok >= (o.need ?? 2)) {
    // Megértés kész: mostantól kimondani kell. Új emlékezeti állapot, holnaptól.
    return { ...n, st: 'p', ok: 0, okDay: '', m: fresh(c.id, now), due: tomorrow };
  }
  n.due = dayStart(now, days);
  return n;
}
/** „Ezt már tudom”: kimondásra áll, és szétterítve jön vissza. */
export function markKnown(c: Card, spread: number, now = Date.now()): Card {
  const r = sched.review({ card: wake(c.m) as never, grade: Rating.Easy as never, now: new Date(now) });
  return { ...c, st: 'p', ok: 2, okDay: dayKey(now), n: c.n + 1, last: now, m: sleep(r.card), due: dayStart(now, 3 + (spread % 12)) };
}
export const isDue = (c: Card, now = Date.now()) => c.due <= now;
/** Megtanult: három külön napon, segítség nélkül kimondta. */
export const isLearned = (c: Card) => c.st === 'p' && c.ok >= 3;
export function recallNow(c: Card, now = Date.now()): number {
  if (!c.m.lastReviewAt) return 0;
  return sched.model.forgettingCurve(wake(c.m) as never, (now - c.m.lastReviewAt) / DAY);
}
