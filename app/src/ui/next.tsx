/** Egy rész vége alatti gombok: a napi terv következő része, vagy vége mára. */
import { todayPlan } from '../engine/plan.ts';
import { openBlock } from '../screens/today.tsx';
import { back, replace } from './nav.ts';
import { Btn } from './base.tsx';

export function NextUp({ main = true, label, onDone = back }: { main?: boolean; label?: string; onDone?: () => void }) {
  // Ismétlés után külön gomb kínálja a következő kört, itt az utána jövő rész áll.
  const b = todayPlan().find((x) => !x.done && (main || x.id !== 'review'));
  return <>{b && <Btn kind={main ? 'main' : 'soft'} onClick={() => openBlock(b, replace)}>Következő: {b.title}</Btn>}<Btn kind={b || !main ? 'quiet' : 'main'} onClick={onDone}>{label ?? (b ? 'Most ennyi elég' : 'Kész mára ennyi')}</Btn></>;
}
