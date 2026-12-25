/** Ukrán billentyűzet a képernyőn: ugyanaz a kiosztás, mint az iPhone ukrán billentyűzetén. */
import { useEffect, useRef } from 'preact/hooks';
import { signal } from '@preact/signals';
import { fx } from '../audio/player.ts';
import { Icon } from './base.tsx';

const ROWS = ['йцукенгшщзхї', 'фівапролджє', 'ґячсмитьбю'];
const showHint = signal('');
export function Keys({ v, set, onEnter, space = true, only }: { v: string; set: (v: string) => void; onEnter?: () => void; space?: boolean; only?: Set<string> }) {
  const val = useRef(v); val.current = v;
  const hit = (c: string) => { fx('tap'); set(c === '⌫' ? val.current.slice(0, -1) : val.current + c); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') set(val.current.slice(0, -1));
      else if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); }
      else if (/^[а-яіїєґ'’ -]$/i.test(e.key)) { e.preventDefault(); set(val.current + (e.key === "'" ? '’' : e.key.toLowerCase())); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });
  const K = ({ c }: { c: string }) => (
    <button type="button" class={'key' + (showHint.value === c ? ' down' : '')} disabled={!!only && !only.has(c)} onPointerDown={(e) => { e.preventDefault(); showHint.value = c; hit(c); }} onPointerUp={() => (showHint.value = '')} onPointerLeave={() => (showHint.value = '')} onPointerCancel={() => (showHint.value = '')}><span>{c}</span></button>
  );
  return (
    <div class="keys" lang="uk">
      {ROWS.map((r, i) => (
        <div key={i}>{[...r].map((c) => <K key={c} c={c} />)}
          {i === 2 && <button type="button" class="key del" aria-label="Törlés" onPointerDown={(e) => { e.preventDefault(); hit('⌫'); }}><Icon n="back" s={20} /></button>}</div>
      ))}
      {space && <div><button type="button" class="key wide2" onPointerDown={(e) => { e.preventDefault(); hit('’'); }}>’</button><button type="button" class="key space" aria-label="Szóköz" onPointerDown={(e) => { e.preventDefault(); hit(' '); }}>szóköz</button><button type="button" class="key wide2" onPointerDown={(e) => { e.preventDefault(); hit('-'); }}>-</button></div>}
    </div>
  );
}
