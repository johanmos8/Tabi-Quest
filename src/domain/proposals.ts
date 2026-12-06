/**
 * Votación y estado derivado de propuestas (T-021 · PLAN-03, PLAN-04, design §3.2).
 * El estado nunca se guarda como resultado de los votos: cada cliente lo deriva igual, lo que lo hace
 * seguro offline y sin conflictos entre escrituras concurrentes (design §5).
 */

/** Quiero (+1), Me da igual (0), Paso (−1) — PLAN-03.1. */
export type Vote = -1 | 0 | 1;

/** `votes.{uid}` dentro de la propuesta. Cada miembro escribe solo su clave. */
export type Votes = Readonly<Record<string, Vote>>;

/** PLAN-03.1, en el orden de los botones. */
export const VOTE_OPTIONS: readonly { vote: Vote; label: string }[] = [
  { vote: 1, label: 'Quiero' },
  { vote: 0, label: 'Me da igual' },
  { vote: -1, label: 'Paso' },
];

/** "+3", "0", "−2": el puntaje con signo (PLAN-03.3, PLAN-04.1). */
export function formatScore(score: number): string {
  if (score > 0) return `+${score}`;
  if (score < 0) return `−${Math.abs(score)}`;
  return '0';
}

export type ProposalStatus = 'open' | 'approved' | 'discarded' | 'no-consensus';

/** Textos de la UI (100 % en español). */
export const PROPOSAL_STATUS_LABEL: Readonly<Record<ProposalStatus, string>> = {
  open: 'Abierta',
  approved: 'Aprobada',
  discarded: 'Descartada',
  'no-consensus': 'Sin consenso',
};

/**
 * Override del organizador (PLAN-04.5). `open` reabre a la fuerza; para volver al cálculo automático
 * el organizador borra el override.
 */
export type ManualStatus = 'open' | 'approved' | 'discarded';

/**
 * Resultado asentado (PLAN-04.6): el primer cliente que deriva Aprobada o Descartada lo escribe, junto con
 * el evento del feed (T-025), para que un cambio en el número de miembros no lo revierta.
 */
export type SettledStatus = 'approved' | 'discarded';

export interface Tally {
  /** Votos "Quiero". */
  up: number;
  /** Votos "Me da igual". */
  neutral: number;
  /** Votos "Paso". */
  down: number;
  /** Suma de votos: el puntaje de PLAN-04.1. */
  score: number;
  /** Cuántos miembros actuales votaron. */
  voters: number;
}

/**
 * Mayoría del grupo (PLAN-04.2, PLAN-04.7): mitad + 1 por defecto (4 de 6), o el umbral que fije el
 * organizador, acotado entre 1 y el número de miembros.
 */
export function majority(memberCount: number, threshold?: number | null): number {
  if (!Number.isInteger(memberCount) || memberCount < 1) {
    throw new RangeError(`El grupo necesita al menos un miembro: ${memberCount}`);
  }
  if (threshold === undefined || threshold === null) return Math.floor(memberCount / 2) + 1;
  if (!Number.isInteger(threshold)) throw new RangeError(`Umbral inválido: ${threshold}`);
  return Math.min(Math.max(threshold, 1), memberCount);
}

/**
 * Cuenta los votos de los miembros actuales. Los votos de quien ya no está en el grupo se ignoran,
 * y cualquier valor fuera de −1/0/1 también (datos corruptos o de una versión futura).
 */
export function tallyVotes(votes: Votes, memberIds: readonly string[]): Tally {
  const tally: Tally = { up: 0, neutral: 0, down: 0, score: 0, voters: 0 };
  for (const uid of new Set(memberIds)) {
    const vote = Object.hasOwn(votes, uid) ? votes[uid] : undefined;
    if (vote === 1) tally.up += 1;
    else if (vote === 0) tally.neutral += 1;
    else if (vote === -1) tally.down += 1;
    else continue;
    tally.voters += 1;
    tally.score += vote;
  }
  return tally;
}

export interface DeriveStatusInput {
  votes: Votes;
  /** Miembros actuales del grupo (sin invitados de solo lectura). */
  memberIds: readonly string[];
  /** `groups/{gid}.settings.majority`; mitad + 1 si no hay. */
  majorityThreshold?: number | null;
  manualStatus?: ManualStatus | null;
  settledStatus?: SettledStatus | null;
}

/**
 * Estado de una propuesta (PLAN-04.2 a 04.6). Prioridad:
 * 1. override del organizador → 2. resultado ya asentado → 3. votos de los miembros actuales.
 */
export function deriveProposalStatus(input: DeriveStatusInput): ProposalStatus {
  if (input.manualStatus) return input.manualStatus;
  if (input.settledStatus) return input.settledStatus;

  const members = new Set(input.memberIds);
  const tally = tallyVotes(input.votes, [...members]);
  const needed = majority(members.size, input.majorityThreshold);

  if (tally.up >= needed && tally.down === 0) return 'approved';
  if (tally.down >= needed) return 'discarded';
  if (tally.voters === members.size) return 'no-consensus';
  return 'open';
}

/**
 * ¿Hay que asentar el resultado ahora? (T-025, PLAN-04.6). Devuelve `approved` o `discarded` solo si los
 * votos de los miembros actuales lo deciden y nadie lo asentó todavía ni hay un override del organizador.
 * El cliente que lo detecta escribe `settledStatus` y el evento del feed en un mismo batch.
 */
export function settlementFor(input: DeriveStatusInput): SettledStatus | null {
  if (input.manualStatus || input.settledStatus) return null;
  const status = deriveProposalStatus(input);
  return status === 'approved' || status === 'discarded' ? status : null;
}

export interface SortableProposal {
  id: string;
  votes: Votes;
  /** Milisegundos desde epoch (UTC). */
  createdAt: number;
}

/**
 * Orden por defecto de la wishlist (PLAN-04.1): puntaje descendente; en empate, más "Quiero";
 * luego la más antigua; y por último el id, para que todos los clientes vean el mismo orden.
 * No modifica la lista recibida.
 */
export function sortProposals<T extends SortableProposal>(
  proposals: readonly T[],
  memberIds: readonly string[],
): T[] {
  const tallies = new Map(proposals.map((p) => [p, tallyVotes(p.votes, memberIds)]));
  return [...proposals].sort((a, b) => {
    const ta = tallies.get(a)!;
    const tb = tallies.get(b)!;
    return (
      tb.score - ta.score ||
      tb.up - ta.up ||
      a.createdAt - b.createdAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );
  });
}

export interface QueueProposal {
  id: string;
  votes: Votes;
  /** Milisegundos desde epoch (UTC); null mientras la creación no llegó al servidor. */
  createdAt: number | null;
  manualStatus?: ManualStatus | null;
  settledStatus?: SettledStatus | null;
}

/**
 * Cola de "Por votar" (T-023 · PLAN-03.4): las propuestas abiertas que `uid` aún no votó, de la más
 * antigua a la más nueva (las recién creadas sin hora del servidor van al final) y por id en empate,
 * para que todos recorran el mismo orden.
 */
export function votingQueue<T extends QueueProposal>(
  proposals: readonly T[],
  uid: string,
  memberIds: readonly string[],
  majorityThreshold?: number | null,
): T[] {
  // Sin miembros (aún no cargaron) no se puede saber qué está abierta: cola vacía, no un error.
  if (memberIds.length === 0) return [];
  const time = (p: T) => p.createdAt ?? Number.MAX_SAFE_INTEGER;
  return proposals
    .filter((p) => !Object.hasOwn(p.votes, uid))
    .filter(
      (p) =>
        deriveProposalStatus({
          votes: p.votes,
          memberIds,
          majorityThreshold: majorityThreshold ?? null,
          manualStatus: p.manualStatus ?? null,
          settledStatus: p.settledStatus ?? null,
        }) === 'open',
    )
    .sort((a, b) => time(a) - time(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Con menos gente no hay "grupo" que decida: no se asienta nada (ver `pendingSettlements`). */
export const MIN_MEMBERS_TO_SETTLE = 2;

/**
 * Qué resultados hay que asentar ahora (T-025 · PLAN-04.2, 04.3, 04.6). Las reglas no pueden contar
 * votos y `settledStatus` se escribe una sola vez, así que solo se decide con la lista COMPLETA de
 * miembros: si `memberIds` no coincide con `memberCount` (el contador que mantiene el servidor; p. ej.
 * una lista a medias que salió de la caché), no se asienta nada. Tampoco con menos de 2 miembros: el
 * organizador recién creado está solo y su propio "Quiero" ya sería mayoría; asentarlo dejaría aprobado
 * para siempre todo lo que proponga antes de invitar (D8: aprueba el grupo).
 */
export function pendingSettlements(
  proposals: readonly QueueProposal[],
  memberIds: readonly string[],
  memberCount: number,
  majorityThreshold?: number | null,
): { id: string; status: SettledStatus }[] {
  if (memberCount < MIN_MEMBERS_TO_SETTLE || new Set(memberIds).size !== memberCount) return [];
  const result: { id: string; status: SettledStatus }[] = [];
  for (const p of proposals) {
    const status = settlementFor({
      votes: p.votes,
      memberIds,
      majorityThreshold: majorityThreshold ?? null,
      manualStatus: p.manualStatus ?? null,
      settledStatus: p.settledStatus ?? null,
    });
    if (status) result.push({ id: p.id, status });
  }
  return result;
}
