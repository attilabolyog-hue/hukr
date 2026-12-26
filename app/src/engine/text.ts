/** Szövegkezelés: hangsúlyjel, összehasonlítás, számok betűvel, magyaros átírás. */
export const ACUTE = '\u0301';
const VOWELS = 'аеєиіїоуюя';
export const isVowel = (c: string) => VOWELS.includes(c.toLowerCase());
export const plain = (s: string) => s.replaceAll(ACUTE, '');
/** Betűzéshez: hangsúly, nagybetű és írásjel nélkül. */
export const spell = (s: string) => plain(s).toLowerCase().replace(/[.!?…,:;«»„”"]/g, '').replace(/\s+/g, ' ').trim();
/** Tulajdonnevek: a tananyagban mondat közben is nagybetűvel állnak. */
const names = new Set<string>();
export const isName = (w: string) => names.has(plain(w).toLowerCase());
export function learnNames(s: string) {
  for (const m of s.matchAll(UK_WORD)) {
    const w = m[0], before = s.slice(0, m.index).trimEnd();
    if (w[0] !== w[0]!.toLowerCase() && before && !/[.!?…–—:;«„“”"»(]$/.test(before)) names.add(plain(w).toLowerCase());
  }
}
export const lowerFirst = (w: string) => (isName(w) ? w : w[0]!.toLowerCase() + w.slice(1));
export const UK_WORD = /[а-яіїєґА-ЯІЇЄҐ\u0301’]+(?:-[а-яіїєґА-ЯІЇЄҐ\u0301’]+)*/g;
export const hasUk = (s: string) => /[а-яіїєґ]/i.test(s);

/** Szigorúbb alak gépeléshez: kisbetű, írásjel és hangsúly nélkül. */
export const strict = (s: string) =>
  plain(s).toLowerCase().replace(/[’'`ʼ′]/g, '’').replace(/[^а-яіїєґ’\d\s-]/g, ' ').replace(/[-\s]+/g, ' ').trim();

/** Beszédhez: a felismerő bizonytalan az и/і és г/ґ pároknál, ezért ezek egyenlők. */
export const loose = (s: string) =>
  strict(digitsToWords(s)).replaceAll('’', '').replace(/[иії]/g, 'і').replaceAll('ґ', 'г').replaceAll('є', 'е');

export function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n]!;
}

// ---------- számok ----------
const U = ['нуль', 'оди́н', 'два', 'три', 'чоти́ри', 'п’ять', 'шість', 'сім', 'ві́сім', 'де́в’ять', 'де́сять', 'одина́дцять', 'двана́дцять', 'трина́дцять', 'чотирна́дцять', 'п’ятна́дцять', 'шістна́дцять', 'сімна́дцять', 'вісімна́дцять', 'дев’ятна́дцять'];
const T = ['', '', 'два́дцять', 'три́дцять', 'со́рок', 'п’ятдеся́т', 'шістдеся́т', 'сімдеся́т', 'вісімдеся́т', 'дев’яно́сто'];
const H = ['', 'сто', 'дві́сті', 'три́ста', 'чоти́риста', 'п’ятсо́т', 'шістсо́т', 'сімсо́т', 'вісімсо́т', 'дев’ятсо́т'];
/** 0–999 999, hangsúllyal; fem: одна́, дві (гри́вня, годи́на). */
export function numUk(n: number, fem = false): string {
  if (n === 0) return U[0]!;
  const out: string[] = [];
  const th = Math.floor(n / 1000), r = n % 1000;
  if (th) { if (th > 1) out.push(under1000(th, true)); out.push(form(th, 'ти́сяча', 'ти́сячі', 'ти́сяч')); }
  if (r) out.push(under1000(r, fem));
  return out.join(' ');
}
function under1000(n: number, fem: boolean): string {
  const o: string[] = [];
  if (n >= 100) o.push(H[Math.floor(n / 100)]!);
  let r = n % 100;
  if (r >= 20) { o.push(T[Math.floor(r / 10)]!); r %= 10; }
  if (r) o.push(fem && r === 1 ? 'одна́' : fem && r === 2 ? 'дві' : U[r]!);
  return o.join(' ');
}
/** Egyeztetés: 1 гри́вня, 2 гри́вні, 5 гри́вень */
export function form(n: number, one: string, few: string, many: string): string {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return many;
  return b === 1 ? one : b >= 2 && b <= 4 ? few : many;
}
export function digitsToWords(s: string): string {
  return s.replace(/(\d{1,2}):(\d{2})/g, '$1 $2').replace(/(\d)[ \u00a0](?=\d{3}\b)/g, '$1').replace(/\d+/g, (d) => (+d < 1e6 ? ' ' + plain(numUk(+d)) + ' ' : d));
}

// ---------- beszéd összevetése ----------
export type Heard = { result: 'ok' | 'part' | 'none'; words: { w: string; hit: 0 | 1 | 2 }[]; score: number };
/** hit: 2 = megvan, 1 = csak a végződés tér el, 0 = hiányzik */
function same(a: string, b: string): 0 | 1 | 2 {
  if (a === b) return 2;
  const d = lev(a, b), n = Math.max(a.length, b.length);
  if (n >= 4 && a.slice(0, Math.min(a.length, b.length) - 1) === b.slice(0, Math.min(a.length, b.length) - 1) && d <= 2) return 1;
  if ((n >= 9 && d <= 2) || (n >= 5 && d <= 1)) return 2;
  return n >= 6 && d <= 2 ? 1 : 0;
}
export function compareSpeech(heard: string[], accepted: string[], keys: string[] = []): Heard {
  let best: Heard = { result: 'none', words: [], score: -1 };
  for (const acc of accepted) {
    const shown = acc.match(UK_WORD) ?? [];
    const want = shown.map((w) => loose(w));
    const ks = keys.flatMap((k) => loose(k).split(' ')).filter(Boolean);
    for (const h of heard.length ? heard : ['']) {
      const got = loose(h).split(' ').filter(Boolean);
      const used = new Set<number>();
      const words = want.map((w, i) => {
        let hit = 0 as 0 | 1 | 2, at = -1;
        got.forEach((g, j) => { if (!used.has(j)) { const s = same(w, g); if (s > hit) { hit = s; at = j; } } });
        // Összetapadt vagy szétvált szavak: a teljes szövegben is keressük.
        const jw = w.replaceAll(' ', '');
        if (!hit && jw.length >= 3 && got.join('').includes(jw)) hit = 2;
        if (at >= 0) used.add(at);
        return { w: shown[i]!, hit };
      });
      // A rövid viszonyszók fele súllyal számítanak.
      const wt = want.map((w) => (w.length <= 2 ? 0.5 : 1));
      const total = wt.reduce((a, b) => a + b, 0) || 1;
      const score = words.reduce((s, x, i) => s + wt[i]! * (x.hit === 2 ? 1 : x.hit === 1 ? 0.7 : 0), 0) / total;
      const keyOk = ks.length > 0 && ks.every((k) => got.some((g) => same(k, g) === 2) || got.join('').includes(k));
      const result = score >= 0.8 || keyOk ? 'ok' : score >= 0.4 ? 'part' : 'none';
      if (score > best.score) best = { result, words, score };
      else if (keyOk) best = { result: "ok", words, score };
    }
  }
  return best;
}

export type Typed = { ok: boolean; typo: boolean; ending: boolean; best: string };
export function compareTyped(input: string, accepted: string[]): Typed {
  const g = strict(input);
  let best = accepted[0] ?? '', bd = 1e9;
  for (const a of accepted) {
    const w = strict(a);
    if (w === g) return { ok: true, typo: false, ending: false, best: a };
    const d = lev(w, g);
    if (d < bd) { bd = d; best = a; }
  }
  const w = strict(best);
  const gw = g.split(' '), ww = w.split(' ');
  // Csak a végződés tér el valamelyik szóban: ez nyelvtani hiba, nem elütés.
  const ending = gw.length === ww.length && gw.every((x, i) => x === ww[i] || (ww[i]!.length >= 3 && x.slice(0, 2) === ww[i]!.slice(0, 2) && lev(x, ww[i]!) <= 2)) && gw.some((x, i) => x !== ww[i] && x.slice(0, -1) === ww[i]!.slice(0, x.length - 1));
  const typo = !ending && bd <= (w.length >= 14 ? 2 : w.length >= 6 ? 1 : 0);
  return { ok: typo, typo, ending, best };
}

// ---------- magyaros átírás kezdőknek ----------
const M: Record<string, string> = { а: 'á', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'je', ж: 'zs', з: 'z', и: 'i', і: 'i', ї: 'ji', й: 'j', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 'sz', т: 't', у: 'u', ф: 'f', х: 'ch', ц: 'c', ч: 'cs', ш: 's', щ: 'scs', ю: 'ju', я: 'já' };
const SOFT: Record<string, string> = { д: 'gy', т: 'ty', н: 'ny', л: 'lj', с: 'szj', з: 'zj', ц: 'cj' };
/** Kiejtési segédlet magyar betűkkel. A hangsúlyos szótag nagybetűs. Az и és az і is „i”, a különbséget a lágy ty, gy, ny mutatja: ти = ti, ті = tyi. */
export function translit(s: string): string {
  return s.replace(UK_WORD, (word) => word.split('-').map(one).join('-'));
}
function one(word: string): string {
  const cs = [...word.toLowerCase()];
  const out: { t: string; v: boolean; st: boolean }[] = [];
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]!;
    if (c === ACUTE) { const l = out.findLast((x) => x.v); if (l) l.st = true; continue; }
    if (c === '’' || c === 'ь') continue;
    const next = cs[i + 1], prev = cs[i - 1];
    if (next && 'ьіяюєї'.includes(next) && SOFT[c]) { out.push({ t: SOFT[c]!, v: false, st: false }); continue; }
    let t = M[c] ?? c;
    const afterCons = prev && !isVowel(prev) && prev !== '’' && prev !== ACUTE && prev !== 'й';
    if ('яює'.includes(c) && afterCons) t = SOFT[prev] ? { я: 'á', ю: 'u', є: 'e' }[c]! : t;
    if (c === 'в' && prev && (isVowel(prev) || prev === ACUTE) && (!next || !isVowel(next))) t = 'u';
    out.push({ t, v: isVowel(c), st: false });
  }
  return out.map((x) => (x.st ? x.t.toUpperCase() : x.t)).join('');
}

/** Szótagolás hangsúlykoppintáshoz: a magánhangzónál vágunk. */
export function syllables(word: string): { t: string; stress: boolean }[] {
  const cs = [...word];
  const parts: { t: string; stress: boolean }[] = [];
  let cur = '', seen = false;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]!;
    if (isVowel(c)) {
      if (seen) {
        // Két magánhangzó között: az utolsó mássalhangzó a következő szótagé.
        const m = /^(.*?[аеєиіїоуюя]\u0301?)(.*)$/i.exec(cur)!;
        const mid = m[2]!, cut = mid.length > 1 ? (/^[рлмнйв][^рл]/i.test(mid) ? 1 : 0) : 0;
        parts.push({ t: m[1]! + mid.slice(0, cut), stress: m[1]!.includes(ACUTE) });
        cur = mid.slice(cut);
      }
      seen = true;
    }
    cur += c;
  }
  parts.push({ t: cur, stress: cur.includes(ACUTE) });
  return parts;
}

/** Magyar névelő és toldalék számokhoz: az 1., a 2., az 52-ből, a 10-ből. */
export const az = (n: number) => (n === 1 || n === 5 || (n >= 50 && n < 60) || (n >= 500 && n < 600) || (n >= 1000 && n < 2000) || (n >= 5000 && n < 6000) ? 'az' : 'a');
export const outOf = (n: number) => {
  const d = n % 10, t = Math.floor(n / 10) % 10;
  const low = d ? [3, 6, 8].includes(d) : t ? [2, 3, 6, 8].includes(t) : n % 1000 !== 0 || n === 0;
  return `${az(n)} ${n}-${low ? 'ból' : 'ből'}`;
};
export const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
