import {
  PROPOSAL_CATEGORIES,
  type ProposalCategory,
  type ProposalDraft,
  type ProposalFields,
} from '@domain/proposalDraft';
import type { ManualStatus, SettledStatus, Vote, Votes } from '@domain/proposals';
import {
  toMillis,
  type SubscribeCallbacks,
  type Unsubscribe,
  type WriteResult,
} from './subscription';

/** Propuesta de la wishlist tal como la ve la app (T-019, design §3.2). */
export interface Proposal extends ProposalFields {
  id: string;
  authorId: string;
  votes: Votes;
  manualStatus: ManualStatus | null;
  settledStatus: SettledStatus | null;
  source: 'user' | 'seed';
  createdAt: number | null;
  updatedAt: number | null;
  deletedAt: number | null;
}

export interface ProposalRepository {
  /** Propuestas no borradas del grupo, en cualquier orden (la UI ordena con `sortProposals`). */
  subscribe(groupId: string, callbacks: SubscribeCallbacks<Proposal[]>): Unsubscribe;
  /** Crea la propuesta con el voto "Quiero" del autor (PLAN-03.5). Rechaza con `invalid-argument`. */
  create(
    groupId: string,
    authorId: string,
    draft: ProposalDraft,
  ): Promise<WriteResult<{ id: string }>>;
  /** Reemplaza los campos editables (lo usa el formulario de edición). */
  update(groupId: string, proposalId: string, draft: ProposalDraft): Promise<WriteResult<void>>;
  /** Borrado lógico: una edición offline que llegue después no la "resucita" (design §3.2). */
  softDelete(groupId: string, proposalId: string): Promise<WriteResult<void>>;
  /**
   * Vota o cambia el voto (T-022 · PLAN-03.1, 03.2). Escribe solo `votes.{uid}`, así dos personas que
   * votan sin red al mismo tiempo nunca se pisan (design §5.2).
   */
  vote(groupId: string, proposalId: string, uid: string, vote: Vote): Promise<WriteResult<void>>;
}

const MANUAL: readonly ManualStatus[] = ['open', 'approved', 'discarded'];
const SETTLED: readonly SettledStatus[] = ['approved', 'discarded'];

/** Valida `groups/{gid}/proposals/{pid}`. Votos inválidos se descartan uno por uno. */
export function parseProposal(id: string, data: unknown): Proposal | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.authorId !== 'string' || typeof d.title !== 'string') return null;
  if (!PROPOSAL_CATEGORIES.includes(d.category as ProposalCategory)) return null;

  const votes: Record<string, Vote> = {};
  if (typeof d.votes === 'object' && d.votes !== null) {
    for (const [uid, v] of Object.entries(d.votes)) {
      if (v === 1 || v === 0 || v === -1) votes[uid] = v;
    }
  }

  return {
    id,
    authorId: d.authorId,
    title: d.title,
    category: d.category as ProposalCategory,
    cityId: typeof d.cityId === 'string' ? d.cityId : 'tbd',
    costJpy: typeof d.costJpy === 'number' && Number.isInteger(d.costJpy) ? d.costJpy : null,
    link: typeof d.link === 'string' ? d.link : null,
    note: typeof d.note === 'string' ? d.note : null,
    votes,
    manualStatus: MANUAL.includes(d.manualStatus as ManualStatus)
      ? (d.manualStatus as ManualStatus)
      : null,
    settledStatus: SETTLED.includes(d.settledStatus as SettledStatus)
      ? (d.settledStatus as SettledStatus)
      : null,
    source: d.source === 'seed' ? 'seed' : 'user',
    createdAt: toMillis(d.createdAt),
    updatedAt: toMillis(d.updatedAt),
    deletedAt: toMillis(d.deletedAt),
  };
}
