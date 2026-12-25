/** A nap hajnali 4-kor vált, hogy az éjfél utáni tanulás még az előző naphoz számítson. */
export const DAY = 864e5;
const SHIFT = 4 * 36e5;
const p2 = (n: number) => String(n).padStart(2, '0');
export function dayKey(ts = Date.now()): string {
  const d = new Date(ts - SHIFT);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
/** A megadott nap (eltolva n nappal) hajnali 4 órája helyi idő szerint. */
export function dayStart(ts = Date.now(), n = 0): number {
  const d = new Date(ts - SHIFT);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 4).getTime();
}
export const keyToDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y!, m! - 1, d!, 12); };
export const addDays = (k: string, n: number) => { const d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d.getTime()); };
export const daysBetween = (a: string, b: string) => Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / DAY);

/** Sorozat: egy lecke megtartja. Hetente egy kihagyott nap magától pihenőnap. */
export function streak(done: (k: string) => boolean, today = dayKey()): { n: number; today: boolean; rest: string[] } {
  const rest: string[] = [];
  const isToday = done(today);
  let k = isToday ? today : addDays(today, -1), n = 0, since = 7;
  for (let i = 0; i < 1000; i++, k = addDays(k, -1)) {
    if (done(k)) { n++; since++; continue; }
    // Csak akkor pihenőnap, ha előtte is tanult, és az előző pihenő óta eltelt hat nap.
    if (since >= 6 && done(addDays(k, -1))) { rest.push(k); since = 0; continue; }
    break;
  }
  return { n, today: isToday, rest };
}
