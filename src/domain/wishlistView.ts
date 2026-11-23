import type { ProposalCategory } from './proposalDraft';
import {
  deriveProposalStatus,
  sortProposals,
  type ManualStatus,
  type ProposalStatus,
  type SettledStatus,
  type Votes,
} from './proposals';

/**
 * Explorar la wishlist (T-024 · PLAN-05.1, 05.2): filtros combinables y orden. TypeScript puro: la
 * pantalla solo pasa las propuestas, los miembros y lo que eligió la persona.
 */

export interface WishlistFilters {
  cityId: string | null;
  category: ProposalCategory | null;
  status: ProposalStatus | null;
  authorId: string | null;
}

export const NO_FILTERS: WishlistFilters = {
  cityId: null,
  category: null,
  status: null,
  authorId: null,
};

/** `score`: puntaje (por defecto, PLAN-04.1); `cost`: más barata primero; `newest`: más nueva primero. */
export type WishlistSort = 'score' | 'cost' | 'newest';

export const WISHLIST_SORT_LABEL: Readonly<Record<WishlistSort, string>> = {
  score: 'Puntaje',
  cost: 'Costo',
  newest: 'Más nuevas',
};

export interface ViewProposal {
  id: string;
  votes: Votes;
  cityId: string;
  category: ProposalCategory;
  authorId: string;
  costJpy: number | null;
  /** Milisegundos desde epoch (UTC); null mientras la creación no llegó al servidor. */
  createdAt: number | null;
  manualStatus: ManualStatus | null;
  settledStatus: SettledStatus | null;
}

export interface WishlistViewInput<T extends ViewProposal> {
  proposals: readonly T[];
  memberIds: readonly string[];
  majorityThreshold?: number | null;
  filters?: WishlistFilters;
  sort?: WishlistSort;
}

export interface WishlistItem<T> {
  proposal: T;
  /** null mientras los miembros no cargan (sin miembros no hay mayoría que calcular). */
  status: ProposalStatus | null;
}

/** Cuántos filtros están puestos (para "Filtros (2)"). */
export function activeFilterCount(filters: WishlistFilters): number {
  return Object.values(filters).filter((v) => v !== null).length;
}

/** Filtra (todas las condiciones a la vez) y ordena. No modifica la lista recibida. */
export function wishlistView<T extends ViewProposal>(
  input: WishlistViewInput<T>,
): WishlistItem<T>[] {
  const { memberIds, filters = NO_FILTERS, sort = 'score' } = input;
  const statusOf = (p: T): ProposalStatus | null =>
    memberIds.length === 0
      ? null
      : deriveProposalStatus({
          votes: p.votes,
          memberIds,
          majorityThreshold: input.majorityThreshold ?? null,
          manualStatus: p.manualStatus,
          settledStatus: p.settledStatus,
        });

  const items = input.proposals
    .map((proposal) => ({ proposal, status: statusOf(proposal) }))
    .filter(
      ({ proposal: p, status }) =>
        (filters.cityId === null || p.cityId === filters.cityId) &&
        (filters.category === null || p.category === filters.category) &&
        (filters.authorId === null || p.authorId === filters.authorId) &&
        (filters.status === null || status === filters.status),
    );

  return sortItems(items, sort, memberIds);
}

/** Recién creada (sin hora del servidor): cuenta como la más nueva. */
const time = (p: ViewProposal) => p.createdAt ?? Number.MAX_SAFE_INTEGER;
/** Desempate final: los ids son únicos, así todos los clientes ven el mismo orden. */
const byId = (a: ViewProposal, b: ViewProposal) => (a.id < b.id ? -1 : 1);

function sortItems<T extends ViewProposal>(
  items: WishlistItem<T>[],
  sort: WishlistSort,
  memberIds: readonly string[],
): WishlistItem<T>[] {
  switch (sort) {
    case 'score': {
      const order = sortProposals(
        items.map((i) => ({ ...i.proposal, createdAt: time(i.proposal) })),
        memberIds,
      ).map((p) => p.id);
      const rank = new Map(order.map((id, index) => [id, index]));
      return [...items].sort((a, b) => rank.get(a.proposal.id)! - rank.get(b.proposal.id)!);
    }
    case 'cost':
      // Sin costo, al final; en empate, la más antigua.
      return [...items].sort(
        (a, b) =>
          (a.proposal.costJpy ?? Number.MAX_SAFE_INTEGER) -
            (b.proposal.costJpy ?? Number.MAX_SAFE_INTEGER) ||
          time(a.proposal) - time(b.proposal) ||
          byId(a.proposal, b.proposal),
      );
    case 'newest':
      return [...items].sort(
        (a, b) => time(b.proposal) - time(a.proposal) || byId(a.proposal, b.proposal),
      );
  }
}
