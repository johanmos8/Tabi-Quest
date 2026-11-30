import { useEffect, useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { DataError, Decision } from '@data/index';

export type DecisionsState =
  | { status: 'loading' }
  | { status: 'ready'; decisions: Decision[] }
  | { status: 'error'; error: DataError };

/** Decisiones del grupo en tiempo real (T-030, NFR-04). */
export function useDecisions(groupId: string): DecisionsState {
  const { decisions } = useAppContainer();
  const [entry, setEntry] = useState<{ id: string; state: DecisionsState } | null>(null);

  useEffect(
    () =>
      decisions.subscribe(groupId, {
        next: (list) => setEntry({ id: groupId, state: { status: 'ready', decisions: list } }),
        error: (error) => setEntry({ id: groupId, state: { status: 'error', error } }),
      }),
    [decisions, groupId],
  );

  return entry?.id === groupId ? entry.state : { status: 'loading' };
}

/** Un `setTimeout` de más de 24,8 días se dispara de inmediato: se espera por tramos. */
const MAX_WAIT = 3_600_000;

/** La hora actual, refrescada cuando vence el próximo cierre y al volver a la app. */
export function useNow(deadlines: readonly number[]): number {
  const [now, setNow] = useState(() => Date.now());
  const future = deadlines.filter((d) => d > now);
  const next = future.length > 0 ? Math.min(...future) : null;

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    document.addEventListener('visibilitychange', refresh);
    const timer =
      next === null
        ? undefined
        : setTimeout(refresh, Math.min(Math.max(next - Date.now(), 0) + 1, MAX_WAIT));
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      clearTimeout(timer);
    };
  }, [next, now]);

  return now;
}
