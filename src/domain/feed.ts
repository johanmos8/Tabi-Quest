/**
 * Eventos del feed del grupo (T-025 · PLAN-04.2, 04.5, PLAN-08.3; base de SOC-02 en T-066).
 * Los eventos automáticos tienen id determinista: si dos clientes detectan lo mismo a la vez, escriben el
 * mismo documento y el servidor se queda con uno solo (design §3.2).
 */

export const FEED_TYPES = [
  'proposal-approved',
  'proposal-discarded',
  'proposal-manual',
  'decision-closed',
] as const;
export type FeedType = (typeof FEED_TYPES)[number];

/** Id determinista de los eventos automáticos. */
export function feedEventId(type: Exclude<FeedType, 'proposal-manual'>, refId: string): string {
  switch (type) {
    case 'proposal-approved':
      return `approved_${refId}`;
    case 'proposal-discarded':
      return `discarded_${refId}`;
    case 'decision-closed':
      return `closed_${refId}`;
  }
}

/** Los cambios manuales del organizador quedan todos registrados: cada uno con su propio id. */
export function manualFeedEventId(proposalId: string, nonce: string): string {
  return `manual_${proposalId}_${nonce}`;
}

export const FEED_TYPE_LABEL: Readonly<Record<FeedType, string>> = {
  'proposal-approved': 'Propuesta aprobada por el grupo',
  'proposal-discarded': 'Propuesta descartada por el grupo',
  'proposal-manual': 'Cambio del organizador',
  'decision-closed': 'Decisión cerrada',
};
