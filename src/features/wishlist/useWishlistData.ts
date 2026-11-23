import { useEffect, useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { DataError, Proposal } from '@data/index';
import { effectiveRates, type EffectiveRates, type PlanningRate, type Rates } from '@domain/money';

export type ProposalsState =
  | { status: 'loading' }
  | { status: 'ready'; proposals: Proposal[] }
  | { status: 'error'; error: DataError };

/** Propuestas del grupo en tiempo real (PLAN-01.7, NFR-04). */
export function useProposals(groupId: string): ProposalsState {
  const { proposals } = useAppContainer();
  const [entry, setEntry] = useState<{ id: string; state: ProposalsState } | null>(null);

  useEffect(
    () =>
      proposals.subscribe(groupId, {
        next: (list) => setEntry({ id: groupId, state: { status: 'ready', proposals: list } }),
        error: (error) => setEntry({ id: groupId, state: { status: 'error', error } }),
      }),
    [proposals, groupId],
  );

  return entry?.id === groupId ? entry.state : { status: 'loading' };
}

/**
 * Tasas para convertir y mostrar montos (PRES-05): la automática de `meta/rates` (job de T-018) con la
 * manual del organizador encima. `null` mientras no haya ninguna: entonces solo se escribe en yenes.
 */
export function useEffectiveRates(
  planningRate: PlanningRate | null | undefined,
): EffectiveRates | null {
  const { rates } = useAppContainer();
  const [auto, setAuto] = useState<Rates | null>(null);

  useEffect(
    () =>
      rates.subscribe({
        next: setAuto,
        // Sin tasa automática (sin red la primera vez, o el job aún no corrió) se sigue en yenes.
        error: () => setAuto(null),
      }),
    [rates],
  );

  return effectiveRates(auto, planningRate ?? null);
}
