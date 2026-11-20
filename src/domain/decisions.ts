/**
 * Tablero de decisiones (T-029 · PLAN-08.1 a 08.5). El estado (abierta, cerrada, empate) se deriva igual en
 * cada cliente a partir de los votos, la fecha de cierre y lo que haya fijado el organizador: nunca se
 * guarda un "status" que dos personas puedan escribir a la vez (design §5).
 */

export const QUESTION_MAX = 200;
export const DESCRIPTION_MAX = 1000;
export const OPTION_LABEL_MAX = 80;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;

/** Tipos de decisión: los semilla de PLAN-08.7 (y el estilo visual, P-G11) más las del grupo. */
export const DECISION_KINDS = [
  'cities',
  'dates',
  'budget',
  'lodging',
  'rail-pass',
  'connectivity',
  'style',
  'custom',
] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

/** `options` se guarda como mapa id → texto: las reglas pueden verificar que cada voto exista. */
export type DecisionOptions = Readonly<Record<string, string>>;
/** `votes.{uid}`: lista de ids de opción (una sola si el voto es simple). */
export type DecisionVotes = Readonly<Record<string, readonly string[]>>;

/** Ids estables `o1`…`o10`; su número da el orden en que se muestran. */
export function optionId(index: number): string {
  return `o${index + 1}`;
}

export function orderedOptions(options: DecisionOptions): Array<{ id: string; label: string }> {
  return Object.entries(options)
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
}

export interface DecisionDraft {
  question: string;
  description?: string | null;
  options: readonly string[];
  multi: boolean;
  /** Milisegundos UTC. */
  closesAt: number;
  kind?: DecisionKind;
}

export interface DecisionFields {
  question: string;
  description: string | null;
  options: Record<string, string>;
  multi: boolean;
  closesAt: number;
  kind: DecisionKind;
}

export type DecisionDraftField = 'question' | 'description' | 'options' | 'closesAt' | 'kind';
export type DecisionDraftResult =
  | { ok: true; value: DecisionFields }
  | { ok: false; errors: Partial<Record<DecisionDraftField, string>> };

/** PLAN-08.1: pregunta, descripción, 2–10 opciones distintas, tipo de voto y fecha de cierre futura. */
export function normalizeDecisionDraft(draft: DecisionDraft, now: number): DecisionDraftResult {
  const errors: Partial<Record<DecisionDraftField, string>> = {};

  const question = squash(draft.question);
  if (!question) errors.question = 'Escribe la pregunta, por ejemplo "¿Qué ciudades visitamos?".';
  else if ([...question].length > QUESTION_MAX)
    errors.question = `Usa máximo ${QUESTION_MAX} caracteres.`;

  const description = squash(draft.description ?? '') || null;
  if (description && [...description].length > DESCRIPTION_MAX) {
    errors.description = `Usa máximo ${DESCRIPTION_MAX} caracteres.`;
  }

  const labels = draft.options.map(squash).filter(Boolean);
  const unique = new Set(labels.map((l) => l.toLocaleLowerCase('es')));
  if (labels.length < MIN_OPTIONS || labels.length > MAX_OPTIONS) {
    errors.options = `Escribe entre ${MIN_OPTIONS} y ${MAX_OPTIONS} opciones.`;
  } else if (unique.size !== labels.length) {
    errors.options = 'Hay opciones repetidas.';
  } else if (labels.some((l) => [...l].length > OPTION_LABEL_MAX)) {
    errors.options = `Cada opción puede tener máximo ${OPTION_LABEL_MAX} caracteres.`;
  }

  if (!Number.isFinite(draft.closesAt) || draft.closesAt <= now) {
    errors.closesAt = 'Elige una fecha de cierre en el futuro.';
  }

  const kind = draft.kind ?? 'custom';
  if (!DECISION_KINDS.includes(kind)) errors.kind = 'Tipo de decisión inválido.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      question,
      description,
      options: Object.fromEntries(labels.map((label, i) => [optionId(i), label])),
      multi: draft.multi,
      closesAt: draft.closesAt,
      kind,
    },
  };
}

/** Valida un voto contra la decisión: opciones existentes, sin repetir, una sola si el voto es simple. */
export function validateDecisionVote(
  decision: { options: DecisionOptions; multi: boolean },
  optionIds: readonly string[],
): { ok: true; value: string[] } | { ok: false; error: string } {
  if (optionIds.length === 0) return { ok: false, error: 'Elige al menos una opción.' };
  if (new Set(optionIds).size !== optionIds.length)
    return { ok: false, error: 'Elegiste una opción dos veces.' };
  if (!decision.multi && optionIds.length > 1)
    return { ok: false, error: 'Elige una sola opción.' };
  if (optionIds.some((id) => !Object.hasOwn(decision.options, id))) {
    return { ok: false, error: 'Esa opción ya no existe.' };
  }
  return { ok: true, value: [...optionIds] };
}

export type DecisionStatus = 'open' | 'closed' | 'tie';

export const DECISION_STATUS_LABEL: Readonly<Record<DecisionStatus, string>> = {
  open: 'Abierta',
  closed: 'Decidida',
  tie: 'Empate — decide el organizador',
};

export interface DecisionState {
  options: DecisionOptions;
  votes: DecisionVotes;
  closesAt: number;
  /** Cierre anticipado del organizador (PLAN-08.5, T-031); null si no. */
  closedAt: number | null;
  /** Opción elegida por el organizador para romper un empate (PLAN-08.4, T-031); null si no. */
  resultOptionId: string | null;
}

export interface DecisionResult {
  status: DecisionStatus;
  /** Votos por opción, contando solo miembros actuales y opciones existentes (PLAN-08.2). */
  counts: Record<string, number>;
  /** Abierta: las que van ganando. Cerrada: la ganadora. Empate: las empatadas. */
  leaders: string[];
  /** Ganadora registrada; null si está abierta o en empate (PLAN-08.3). */
  resultOptionId: string | null;
  voters: string[];
  /** Quién falta por votar (PLAN-08.2). */
  pending: string[];
  /** Todos votaron antes del cierre: el organizador puede cerrarla ya (PLAN-08.5). */
  canCloseEarly: boolean;
}

/** Estado y resultado de una decisión en el instante `now` (milisegundos UTC). */
export function deriveDecisionResult(
  decision: DecisionState,
  memberIds: readonly string[],
  now: number,
): DecisionResult {
  const members = [...new Set(memberIds)];
  const counts: Record<string, number> = Object.fromEntries(
    Object.keys(decision.options).map((id) => [id, 0]),
  );
  const voters: string[] = [];

  for (const uid of members) {
    const vote = Object.hasOwn(decision.votes, uid) ? decision.votes[uid] : undefined;
    const valid = [...new Set(vote ?? [])].filter((id) => Object.hasOwn(counts, id));
    if (valid.length === 0) continue;
    voters.push(uid);
    for (const id of valid) counts[id]! += 1;
  }

  const pending = members.filter((uid) => !voters.includes(uid));
  const max = Math.max(0, ...Object.values(counts));
  const top = orderedOptions(decision.options)
    .map((o) => o.id)
    .filter((id) => max > 0 && counts[id] === max);

  const closed = decision.closedAt !== null || now >= decision.closesAt;
  const base = { counts, voters, pending };

  if (!closed) {
    return {
      ...base,
      status: 'open',
      leaders: top,
      resultOptionId: null,
      canCloseEarly: members.length > 0 && pending.length === 0,
    };
  }

  // Ganadora clara: gana, aunque haya un resultOptionId (el organizador solo decide empates, PLAN-08.4;
  // las reglas no pueden contar votos, así que esta restricción la garantiza la derivación).
  if (top.length === 1) {
    return {
      ...base,
      status: 'closed',
      leaders: top,
      resultOptionId: top[0]!,
      canCloseEarly: false,
    };
  }
  // Empate entre las más votadas, o nadie votó: decide el organizador entre las empatadas.
  const tied = top.length > 0 ? top : orderedOptions(decision.options).map((o) => o.id);
  const chosen = decision.resultOptionId;
  if (chosen !== null && tied.includes(chosen)) {
    return {
      ...base,
      status: 'closed',
      leaders: [chosen],
      resultOptionId: chosen,
      canCloseEarly: false,
    };
  }
  return { ...base, status: 'tie', leaders: tied, resultOptionId: null, canCloseEarly: false };
}

export interface DecisionLike extends DecisionState {
  id: string;
}

export interface DecisionWithResult<T extends DecisionLike> {
  decision: T;
  result: DecisionResult;
}

export interface DecisionBoard<T extends DecisionLike> {
  /** Abiertas, primero las que cierran antes. */
  open: Array<DecisionWithResult<T>>;
  /** Empatadas al cerrar: esperan al organizador (PLAN-08.4). Primero las más antiguas. */
  needsOrganizer: Array<DecisionWithResult<T>>;
  /** Pestaña "Decidido" (PLAN-08.6): primero las cerradas más recientemente. */
  decided: Array<DecisionWithResult<T>>;
}

/** Momento en que la decisión se cerró: el cierre anticipado o la fecha límite. */
export function closedMoment(decision: Pick<DecisionState, 'closedAt' | 'closesAt'>): number {
  return decision.closedAt ?? decision.closesAt;
}

/** Arma el tablero (T-031): cada decisión con su resultado, repartida y ordenada. */
export function buildDecisionBoard<T extends DecisionLike>(
  decisions: readonly T[],
  memberIds: readonly string[],
  now: number,
): DecisionBoard<T> {
  const board: DecisionBoard<T> = { open: [], needsOrganizer: [], decided: [] };
  for (const decision of decisions) {
    const entry = { decision, result: deriveDecisionResult(decision, memberIds, now) };
    if (entry.result.status === 'open') board.open.push(entry);
    else if (entry.result.status === 'tie') board.needsOrganizer.push(entry);
    else board.decided.push(entry);
  }
  const byId = (a: DecisionWithResult<T>, b: DecisionWithResult<T>) =>
    a.decision.id < b.decision.id ? -1 : a.decision.id > b.decision.id ? 1 : 0;
  board.open.sort((a, b) => a.decision.closesAt - b.decision.closesAt || byId(a, b));
  board.needsOrganizer.sort(
    (a, b) => closedMoment(a.decision) - closedMoment(b.decision) || byId(a, b),
  );
  board.decided.sort((a, b) => closedMoment(b.decision) - closedMoment(a.decision) || byId(a, b));
  return board;
}

function squash(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}
