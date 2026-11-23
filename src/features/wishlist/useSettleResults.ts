import { useEffect, useRef } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { Group, Member, Proposal } from '@data/index';
import { pendingSettlements } from '@domain/proposals';

/**
 * Asienta lo que el grupo ya decidió (T-025 · PLAN-04.2, 04.3, 04.6): cuando los votos aprueban o
 * descartan una propuesta, este cliente escribe `settledStatus` y el evento del feed en un batch.
 * Si otro miembro lo hace a la vez, el servidor se queda con uno solo (`settle` es idempotente).
 * Corre en segundo plano en las pantallas que muestran votos; cada propuesta se intenta una vez por
 * pantalla, y solo con la lista completa de miembros (`pendingSettlements`).
 */
export function useSettleResults(
  groupId: string,
  proposals: readonly Proposal[] | null,
  group: Group | null,
  members: readonly Member[],
): void {
  const repo = useAppContainer().proposals;
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (!proposals || !group) return;
    const pending = pendingSettlements(
      proposals,
      members.map((m) => m.uid),
      group.memberCount,
      group.settings.majority,
    ).filter((s) => !tried.current.has(s.id));
    for (const { id, status } of pending) {
      tried.current.add(id);
      // Sin aviso: si falla (p. ej. otro lo asentó distinto antes), el próximo que abra la lista reintenta.
      repo.settle(groupId, id, status).then(
        ({ committed }) => committed.catch(() => undefined),
        () => undefined,
      );
    }
  }, [repo, groupId, proposals, group, members]);
}
