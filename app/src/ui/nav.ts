import { signal } from '@preact/signals';
import type { Ex } from '../engine/compose.ts';

export type Tab = 'ma' | 'ut' | 'gyak' | 'szotar' | 'en';
export interface LessonSpec {
  title: string; exs: Ex[]; unit?: string;
  /** a végén ezt a csomópontot pipáljuk ki */
  node?: string;
  kind: 'words' | 'grammar' | 'review' | 'check' | 'mix' | 'speak';
}
export type Page =
  | { p: 'tabs' }
  | { p: 'unit'; id: string }
  | { p: 'lesson'; spec: LessonSpec }
  | { p: 'dialog'; id: string; pass?: number }
  | { p: 'story'; id: string }
  | { p: 'alphabet' } | { p: 'letters'; n: number }
  | { p: 'sounds' } | { p: 'stress' }
  | { p: 'grammar'; id?: string }
  | { p: 'phrases'; id?: string }
  | { p: 'zak' }
  | { p: 'mystory'; id?: string }
  | { p: 'bingo' } | { p: 'cross' } | { p: 'search' } | { p: 'rush' }
  | { p: 'settings' } | { p: 'backup' } | { p: 'partner' } | { p: 'aiprompt' } | { p: 'method' } | { p: 'words' } | { p: 'reminders' } | { p: 'flags' };

export const tab = signal<Tab>('ma');
/** Minden megnyitott lapnak saját kulcsa van, így két egymás utáni lecke sosem örökli egymás állapotát. */
export type Entry = Page & { k: number };
let seq = 0;
export const stack = signal<Entry[]>([{ p: 'tabs', k: 0 }]);
/** Alulról feljövő lap tartalma; null, ha nincs nyitva. */
export const sheet = signal<null | (() => preact.ComponentChildren)>(null);
export const toastMsg = signal<string | null>(null);
let tt = 0;
export function toast(s: string) { toastMsg.value = s; clearTimeout(tt); tt = setTimeout(() => (toastMsg.value = null), 2600) as unknown as number; }

export function push(p: Page) {
  sheet.value = null;
  stack.value = [...stack.value, { ...p, k: ++seq }];
  history.pushState({ n: stack.value.length }, '');
}
export function replace(p: Page) { sheet.value = null; stack.value = [...stack.value.slice(0, -1), { ...p, k: ++seq }]; }
export function back() { if (stack.value.length > 1) history.back(); }
export function home(t: Tab = tab.value) {
  tab.value = t;
  const n = stack.value.length - 1;
  if (n > 0) history.go(-n);
}
export function initNav() {
  history.replaceState({ n: 1 }, '');
  addEventListener('popstate', (e) => {
    const n = Math.max(1, (e.state as { n?: number } | null)?.n ?? 1);
    sheet.value = null;
    if (n < stack.value.length) stack.value = stack.value.slice(0, n);
  });
}
