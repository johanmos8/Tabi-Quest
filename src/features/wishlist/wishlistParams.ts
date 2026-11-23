import { PROPOSAL_CATEGORIES, type ProposalCategory } from '@domain/proposalDraft';
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from '@domain/proposals';
import {
  NO_FILTERS,
  WISHLIST_SORT_LABEL,
  type WishlistFilters,
  type WishlistSort,
} from '@domain/wishlistView';

/**
 * Filtros y orden de la Wishlist en la URL (T-024): sobreviven a ir y volver de una propuesta, y el
 * link se puede compartir. Lo que no se reconoce se ignora.
 */
const KEYS = {
  cityId: 'ciudad',
  category: 'categoria',
  status: 'estado',
  authorId: 'autor',
} as const;
const SORT_KEY = 'orden';

const isCategory = (v: string): v is ProposalCategory =>
  (PROPOSAL_CATEGORIES as readonly string[]).includes(v);
const isStatus = (v: string): v is ProposalStatus => Object.hasOwn(PROPOSAL_STATUS_LABEL, v);
const isSort = (v: string): v is WishlistSort => Object.hasOwn(WISHLIST_SORT_LABEL, v);

export function readWishlistParams(params: URLSearchParams): {
  filters: WishlistFilters;
  sort: WishlistSort;
} {
  const get = (key: string) => params.get(key) || null;
  const category = get(KEYS.category);
  const status = get(KEYS.status);
  const sort = get(SORT_KEY);
  return {
    filters: {
      ...NO_FILTERS,
      cityId: get(KEYS.cityId),
      category: category && isCategory(category) ? category : null,
      status: status && isStatus(status) ? status : null,
      authorId: get(KEYS.authorId),
    },
    sort: sort && isSort(sort) ? sort : 'score',
  };
}

export function writeWishlistParams(filters: WishlistFilters, sort: WishlistSort): URLSearchParams {
  const params = new URLSearchParams();
  for (const [field, key] of Object.entries(KEYS) as [keyof WishlistFilters, string][]) {
    const value = filters[field];
    if (value !== null) params.set(key, value);
  }
  if (sort !== 'score') params.set(SORT_KEY, sort);
  return params;
}
