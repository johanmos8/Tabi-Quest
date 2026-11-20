import { FEED_TYPES, type FeedType } from '@domain/feed';
import { toMillis, type SubscribeCallbacks, type Unsubscribe } from './subscription';

/** Evento del feed del grupo (T-025). Solo se crean; nunca se editan ni se borran. */
export interface FeedEvent {
  id: string;
  type: FeedType;
  /** Id de la propuesta o decisión a la que se refiere. */
  refId: string;
  /** Quién lo provocó; null en los eventos automáticos ("lo decidió el grupo"). */
  actorId: string | null;
  at: number | null;
  /** Detalle según el tipo: `manualStatus`, `status`, `resultOptionId`… */
  data: Readonly<Record<string, string | null>>;
}

export interface FeedRepository {
  /** Los eventos más recientes primero (los primeros 30; la paginación llega con T-066). */
  subscribe(groupId: string, callbacks: SubscribeCallbacks<FeedEvent[]>): Unsubscribe;
}

/** Valida `groups/{gid}/feed/{eventId}`. */
export function parseFeedEvent(id: string, data: unknown): FeedEvent | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (!FEED_TYPES.includes(d.type as FeedType) || typeof d.refId !== 'string') return null;
  const detail: Record<string, string | null> = {};
  if (typeof d.data === 'object' && d.data !== null) {
    for (const [key, value] of Object.entries(d.data)) {
      if (typeof value === 'string' || value === null) detail[key] = value;
    }
  }
  return {
    id,
    type: d.type as FeedType,
    refId: d.refId,
    actorId: typeof d.actorId === 'string' ? d.actorId : null,
    at: toMillis(d.at),
    data: detail,
  };
}
