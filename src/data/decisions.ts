import {
  DECISION_KINDS,
  type DecisionDraft,
  type DecisionKind,
  type DecisionState,
} from '@domain/decisions';
import {
  toMillis,
  type SubscribeCallbacks,
  type Unsubscribe,
  type WriteResult,
} from './subscription';

/** Decisión del tablero tal como la ve la app (T-029, design §3.2). */
export interface Decision extends DecisionState {
  id: string;
  authorId: string;
  question: string;
  description: string | null;
  multi: boolean;
  kind: DecisionKind;
  createdAt: number | null;
}

export interface DecisionRepository {
  /** Decisiones del grupo, abiertas y cerradas; la UI deriva el estado con `deriveDecisionResult`. */
  subscribe(groupId: string, callbacks: SubscribeCallbacks<Decision[]>): Unsubscribe;
  /** Crea la decisión (PLAN-08.1). Rechaza con `invalid-argument`. */
  create(
    groupId: string,
    authorId: string,
    draft: DecisionDraft,
  ): Promise<WriteResult<{ id: string }>>;
  /**
   * Vota o cambia el voto: escribe solo `votes.{uid}`. Si el voto llega después del cierre (por ejemplo,
   * hecho sin red), las reglas lo rechazan con la hora del servidor y `committed` falla con
   * `permission-denied` (T-031 muestra el aviso).
   */
  vote(
    groupId: string,
    decisionId: string,
    uid: string,
    optionIds: readonly string[],
  ): Promise<WriteResult<void>>;
  /**
   * Cierre anticipado del organizador (PLAN-08.5): solo si ya votaron todos y antes de la fecha límite;
   * lo verifican las reglas.
   */
  closeEarly(groupId: string, decisionId: string): Promise<WriteResult<void>>;
  /**
   * El organizador elige el resultado de un empate (PLAN-08.4): solo una vez, solo cerrada y con una opción
   * existente. Si no había empate de verdad, la derivación ignora la elección.
   */
  resolveTie(groupId: string, decisionId: string, optionId: string): Promise<WriteResult<void>>;
  /**
   * Registra en el feed que la decisión se cerró (T-025, PLAN-08.3): `feed/closed_{did}`. Lo escribe
   * cualquier miembro que detecte el cierre; idempotente como `ProposalRepository.settle`.
   */
  recordClosed(
    groupId: string,
    decisionId: string,
    result: { status: 'closed' | 'tie'; resultOptionId: string | null },
  ): Promise<WriteResult<void>>;
}

/** Valida `groups/{gid}/decisions/{did}`. */
export function parseDecision(id: string, data: unknown): Decision | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.authorId !== 'string' || typeof d.question !== 'string') return null;
  const closesAt = toMillis(d.closesAt);
  if (closesAt === null || typeof d.options !== 'object' || d.options === null) return null;

  const options: Record<string, string> = {};
  for (const [key, label] of Object.entries(d.options)) {
    if (/^o\d+$/.test(key) && typeof label === 'string') options[key] = label;
  }
  if (Object.keys(options).length < 2) return null;

  const votes: Record<string, string[]> = {};
  if (typeof d.votes === 'object' && d.votes !== null) {
    for (const [uid, list] of Object.entries(d.votes)) {
      if (Array.isArray(list)) votes[uid] = list.filter((x): x is string => typeof x === 'string');
    }
  }

  return {
    id,
    authorId: d.authorId,
    question: d.question,
    description: typeof d.description === 'string' ? d.description : null,
    options,
    multi: d.multi === true,
    kind: DECISION_KINDS.includes(d.kind as DecisionKind) ? (d.kind as DecisionKind) : 'custom',
    votes,
    closesAt,
    closedAt: toMillis(d.closedAt),
    resultOptionId: typeof d.resultOptionId === 'string' ? d.resultOptionId : null,
    createdAt: toMillis(d.createdAt),
  };
}
