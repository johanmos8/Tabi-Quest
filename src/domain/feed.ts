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

const MANUAL_TEXT: Readonly<Record<string, string>> = {
  approved: 'aprobó',
  discarded: 'descartó',
  open: 'reabrió',
};

/**
 * Una línea por evento para "Lo último del grupo" (T-025). `title` es el de la propuesta o decisión
 * (si ya no existe, se dice sin título); `actor`, el apodo de quien lo hizo.
 */
export function feedEventText(
  event: { type: FeedType; data: Readonly<Record<string, string | null>> },
  title: string | null,
  actor: string | null,
): string {
  const what = title ? `«${title}»` : 'una propuesta';
  switch (event.type) {
    case 'proposal-approved':
      return `El grupo aprobó ${what}`;
    case 'proposal-discarded':
      return `El grupo descartó ${what}`;
    case 'proposal-manual': {
      const who = actor ?? 'El organizador';
      const verb = MANUAL_TEXT[event.data.manualStatus ?? ''];
      return verb ? `${who} ${verb} ${what}` : `${who} devolvió ${what} a los votos`;
    }
    case 'decision-closed':
      return title ? `Se cerró la decisión «${title}»` : 'Se cerró una decisión';
  }
}
