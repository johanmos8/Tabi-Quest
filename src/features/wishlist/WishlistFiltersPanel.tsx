import type { Member } from '@data/index';
import { CITIES, CITY_TBD, CITY_TBD_LABEL } from '@domain/groups';
import { PROPOSAL_CATEGORIES, PROPOSAL_CATEGORY_LABEL } from '@domain/proposalDraft';
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from '@domain/proposals';
import {
  activeFilterCount,
  NO_FILTERS,
  WISHLIST_SORT_LABEL,
  type WishlistFilters,
  type WishlistSort,
} from '@domain/wishlistView';
import { Button, ChipGroup } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';

/** Valor del chip "Todas": los radios necesitan un valor; `''` vuelve a `null`. */
const ALL = '';

const CITY_OPTIONS = [
  { value: ALL, label: 'Todas' },
  ...CITIES.map((c) => ({ value: c.id, label: c.label })),
  { value: CITY_TBD, label: CITY_TBD_LABEL },
];
const CATEGORY_OPTIONS = [
  { value: ALL, label: 'Todas' },
  ...PROPOSAL_CATEGORIES.map((c) => ({ value: c, label: PROPOSAL_CATEGORY_LABEL[c] })),
];
const STATUS_OPTIONS = [
  { value: ALL, label: 'Todos' },
  ...(Object.entries(PROPOSAL_STATUS_LABEL) as [ProposalStatus, string][]).map(
    ([value, label]) => ({
      value,
      label,
    }),
  ),
];
const SORT_OPTIONS = (Object.entries(WISHLIST_SORT_LABEL) as [WishlistSort, string][]).map(
  ([value, label]) => ({ value, label }),
);

/**
 * Filtros combinables y orden (T-024 · PLAN-05.1, 05.2). Plegado por defecto para que la lista quede a
 * la vista; el resumen dice cuántos filtros hay puestos.
 */
export function WishlistFiltersPanel({
  filters,
  sort,
  members,
  onChange,
}: {
  filters: WishlistFilters;
  sort: WishlistSort;
  members: readonly Member[];
  onChange: (filters: WishlistFilters, sort: WishlistSort) => void;
}) {
  const active = activeFilterCount(filters);
  const set = <K extends keyof WishlistFilters>(key: K, value: string) =>
    onChange({ ...filters, [key]: value === ALL ? null : value }, sort);

  return (
    <details className="mb-3 rounded-control border border-border bg-surface" open={active > 0}>
      <summary
        className={cn(TOUCH_TARGET, 'flex cursor-pointer items-center px-4 font-bold select-none')}
      >
        Filtros y orden
        {active > 0 && <span className="ml-2 text-sm text-muted">({active} activos)</span>}
      </summary>
      <div className="flex flex-col gap-5 border-t border-border p-4">
        <ChipGroup
          legend="Ordenar por"
          name="orden"
          options={SORT_OPTIONS}
          value={sort}
          onChange={(value) => onChange(filters, value as WishlistSort)}
        />
        <ChipGroup
          legend="Ciudad"
          name="filtro-ciudad"
          options={CITY_OPTIONS}
          value={filters.cityId ?? ALL}
          onChange={(value) => set('cityId', value)}
        />
        <ChipGroup
          legend="Categoría"
          name="filtro-categoria"
          options={CATEGORY_OPTIONS}
          value={filters.category ?? ALL}
          onChange={(value) => set('category', value)}
        />
        <ChipGroup
          legend="Estado"
          name="filtro-estado"
          options={STATUS_OPTIONS}
          value={filters.status ?? ALL}
          onChange={(value) => set('status', value)}
        />
        <ChipGroup
          legend="Quién la propuso"
          name="filtro-autor"
          options={[
            { value: ALL, label: 'Todos' },
            ...members.map((m) => ({ value: m.uid, label: m.nickname })),
          ]}
          value={filters.authorId ?? ALL}
          onChange={(value) => set('authorId', value)}
        />
        {active > 0 && (
          <Button variant="secondary" onClick={() => onChange(NO_FILTERS, sort)}>
            Quitar filtros
          </Button>
        )}
      </div>
    </details>
  );
}
