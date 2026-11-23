import { describe, expect, it } from 'vitest';
import type { Votes } from './proposals';
import {
  activeFilterCount,
  NO_FILTERS,
  wishlistView,
  type ViewProposal,
  type WishlistFilters,
} from './wishlistView';

/** T-024 · PLAN-05.1, 05.2. Grupo de 6. */
const SIX = ['ana', 'beto', 'caro', 'dani', 'eva', 'fer'];

function p(id: string, overrides: Partial<ViewProposal> = {}): ViewProposal {
  return {
    id,
    votes: {},
    cityId: 'tbd',
    category: 'place',
    authorId: 'ana',
    costJpy: null,
    createdAt: 1,
    manualStatus: null,
    settledStatus: null,
    ...overrides,
  };
}

const up = (...uids: string[]): Votes => Object.fromEntries(uids.map((u) => [u, 1]));

const LIST = [
  p('ramen-kioto', {
    cityId: 'kyoto',
    category: 'food',
    costJpy: 1200,
    createdAt: 10,
    votes: up('ana'),
  }),
  p('templo-kioto', {
    cityId: 'kyoto',
    category: 'temple',
    costJpy: 500,
    createdAt: 20,
    authorId: 'beto',
  }),
  p('ramen-osaka', { cityId: 'osaka', category: 'food', createdAt: 30, votes: up('ana', 'beto') }),
  p('aprobada', {
    cityId: 'kyoto',
    category: 'food',
    costJpy: 3000,
    createdAt: 5,
    authorId: 'beto',
    votes: up('ana', 'beto', 'caro', 'dani'),
  }),
];

const ids = (filters: Partial<WishlistFilters>, sort?: 'score' | 'cost' | 'newest') =>
  wishlistView({
    proposals: LIST,
    memberIds: SIX,
    filters: { ...NO_FILTERS, ...filters },
    ...(sort ? { sort } : {}),
  }).map((i) => i.proposal.id);

describe('filtros combinables (PLAN-05.1)', () => {
  it('sin filtros, todas', () => {
    expect(ids({})).toHaveLength(4);
  });

  it('Kioto + Comida', () => {
    expect(ids({ cityId: 'kyoto', category: 'food' }).sort()).toEqual(['aprobada', 'ramen-kioto']);
  });

  it('por estado derivado de los votos', () => {
    expect(ids({ status: 'approved' })).toEqual(['aprobada']);
    expect(ids({ status: 'open' })).not.toContain('aprobada');
  });

  it('por autor, combinado con ciudad', () => {
    expect(ids({ authorId: 'beto', cityId: 'kyoto' }).sort()).toEqual(['aprobada', 'templo-kioto']);
  });

  it('cuenta los filtros puestos', () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...NO_FILTERS, cityId: 'kyoto', status: 'open' })).toBe(2);
  });
});

describe('orden (PLAN-05.2)', () => {
  it('por defecto, puntaje (PLAN-04.1): más puntaje, luego más "Quiero", luego la más antigua', () => {
    expect(ids({})).toEqual(['aprobada', 'ramen-osaka', 'ramen-kioto', 'templo-kioto']);
  });

  it('por costo: la más barata primero; sin costo al final', () => {
    expect(ids({}, 'cost')).toEqual(['templo-kioto', 'ramen-kioto', 'aprobada', 'ramen-osaka']);
  });

  it('por costo, en empate la más antigua y luego por id', () => {
    const list = [
      p('b', { costJpy: 100, createdAt: 2 }),
      p('c', { costJpy: 100, createdAt: 1 }),
      p('a', { costJpy: 100, createdAt: 2 }),
    ];
    expect(
      wishlistView({ proposals: list, memberIds: SIX, sort: 'cost' }).map((i) => i.proposal.id),
    ).toEqual(['c', 'a', 'b']);
  });

  it('más nuevas primero; las recién creadas sin hora del servidor, arriba', () => {
    const list = [...LIST, p('recien', { createdAt: null })];
    expect(
      wishlistView({ proposals: list, memberIds: SIX, sort: 'newest' }).map((i) => i.proposal.id),
    ).toEqual(['recien', 'ramen-osaka', 'templo-kioto', 'ramen-kioto', 'aprobada']);
  });

  it('en empate de fecha, por id', () => {
    const list = [p('b', { createdAt: 1 }), p('a', { createdAt: 1 })];
    expect(
      wishlistView({ proposals: list, memberIds: SIX, sort: 'newest' }).map((i) => i.proposal.id),
    ).toEqual(['a', 'b']);
  });
});

describe('estado de cada propuesta', () => {
  it('trae el estado derivado y respeta el umbral del organizador', () => {
    const items = wishlistView({
      proposals: [p('x', { votes: up('ana', 'beto') })],
      memberIds: SIX,
      majorityThreshold: 2,
    });
    expect(items[0]!.status).toBe('approved');
  });

  it('respeta el override y el resultado asentado', () => {
    const items = wishlistView({
      proposals: [
        p('m', { manualStatus: 'discarded' }),
        p('s', { settledStatus: 'approved', createdAt: 2 }),
      ],
      memberIds: SIX,
      sort: 'newest',
    });
    expect(items.map((i) => i.status)).toEqual(['approved', 'discarded']);
  });

  it('sin miembros cargados el estado es null y filtrar por estado no muestra nada', () => {
    expect(wishlistView({ proposals: LIST, memberIds: [] })[0]!.status).toBeNull();
    expect(
      wishlistView({ proposals: LIST, memberIds: [], filters: { ...NO_FILTERS, status: 'open' } }),
    ).toEqual([]);
  });
});

describe('desempate por id', () => {
  it('el mismo orden venga como venga la lista', () => {
    const a = p('a');
    const b = p('b');
    const c = p('c');
    for (const list of [
      [a, b, c],
      [c, b, a],
      [b, c, a],
    ]) {
      expect(
        wishlistView({ proposals: list, memberIds: SIX, sort: 'newest' }).map((i) => i.proposal.id),
      ).toEqual(['a', 'b', 'c']);
    }
  });
});
