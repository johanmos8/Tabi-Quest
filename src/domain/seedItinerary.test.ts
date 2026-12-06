import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import seed from '../content/seed-itinerary.json';
import { CITIES } from './groups';
import { normalizeProposalDraft, PROPOSAL_CATEGORIES } from './proposalDraft';
import {
  planSeedLoad,
  planSeedRemoval,
  SEED_LABEL,
  seedProposalId,
  type SeedItem,
} from './seedItinerary';

/** T-026 · ITIN-08.1, 08.2, 08.4. */

/** Schema del contenido (criterio de T-026): el JSON empaquetado debe cumplirlo siempre. */
const SeedSchema = z.strictObject({
  version: z.literal(1),
  notice: z.string().min(1),
  items: z
    .array(
      z.strictObject({
        id: z.string().regex(/^d\d{2}-[a-z0-9-]+$/),
        day: z.int().min(1).max(15),
        cityId: z.enum(CITIES.map((c) => c.id) as [string, ...string[]]),
        category: z.enum(PROPOSAL_CATEGORIES),
        title: z.string().min(1).max(120),
        costJpy: z.int().min(0).max(100_000).nullable(),
        note: z.string().min(1).max(1000).nullable(),
      }),
    )
    .min(40)
    .max(60),
});

describe('contenido: src/content/seed-itinerary.json', () => {
  it('cumple el schema', () => {
    const result = SeedSchema.safeParse(seed);
    expect(result.success ? [] : result.error.issues).toEqual([]);
  });

  it('tiene unas 45 actividades, ids únicos y todos los días del 1 al 15', () => {
    const ids = seed.items.map((i) => i.id);
    expect(ids.length).toBeGreaterThanOrEqual(40);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(seed.items.map((i) => i.day))).toEqual(
      new Set(Array.from({ length: 15 }, (_, i) => i + 1)),
    );
  });

  it('el prefijo del id coincide con su día', () => {
    for (const item of seed.items)
      expect(item.id.slice(1, 3)).toBe(String(item.day).padStart(2, '0'));
  });

  it('cada actividad pasa la misma validación que una propuesta del formulario', () => {
    for (const item of seed.items) {
      const result = normalizeProposalDraft(item);
      expect(result.ok, item.id).toBe(true);
    }
  });

  it('avisa que los costos son aproximados', () => {
    expect(seed.notice).toMatch(/aproximados/);
  });
});

describe('planSeedLoad (ITIN-08.2: cargar dos veces no duplica)', () => {
  const items: SeedItem[] = [
    {
      id: 'd02-sensoji',
      day: 2,
      cityId: 'tokyo',
      category: 'temple',
      title: 'Senso-ji',
      costJpy: 0,
      note: null,
    },
    {
      id: 'd09-nishiki',
      day: 9,
      cityId: 'kyoto',
      category: 'food',
      title: ' Mercado  Nishiki ',
      costJpy: 2500,
      note: 'Efectivo',
    },
    {
      id: 'd12-castillo',
      day: 12,
      cityId: 'osaka',
      category: 'place',
      title: 'Castillo',
      costJpy: null,
      note: null,
    },
  ];

  it('en un grupo sin ejemplo crea todo, normalizado y con su día sugerido', () => {
    const plan = planSeedLoad(items, []);
    expect(plan.restore).toEqual([]);
    expect(plan.create.map((c) => c.id)).toEqual([
      'seed-d02-sensoji',
      'seed-d09-nishiki',
      'seed-d12-castillo',
    ]);
    expect(plan.create[1]).toEqual({
      id: 'seed-d09-nishiki',
      suggestedDay: 9,
      fields: {
        title: 'Mercado Nishiki',
        category: 'food',
        cityId: 'kyoto',
        costJpy: 2500,
        link: null,
        note: 'Efectivo',
      },
    });
  });

  it('la segunda carga no crea nada', () => {
    const existing = items.map((i) => ({ id: seedProposalId(i.id), deleted: false }));
    expect(planSeedLoad(items, existing)).toEqual({ create: [], restore: [] });
  });

  it('restaura las eliminadas y crea solo las que faltan', () => {
    const plan = planSeedLoad(items, [
      { id: 'seed-d02-sensoji', deleted: true },
      { id: 'seed-d09-nishiki', deleted: false },
    ]);
    expect(plan.restore).toEqual(['seed-d02-sensoji']);
    expect(plan.create.map((c) => c.id)).toEqual(['seed-d12-castillo']);
  });

  it('un elemento inválido se rechaza con su id', () => {
    expect(() => planSeedLoad([{ ...items[0]!, id: 'd02-roto', category: 'karaoke' }], [])).toThrow(
      /d02-roto/,
    );
  });

  it('el contenido real se planifica completo', () => {
    expect(planSeedLoad(seed.items, []).create).toHaveLength(seed.items.length);
  });
});

describe('planSeedRemoval (ITIN-08.4)', () => {
  it('quita solo las que siguen visibles', () => {
    expect(
      planSeedRemoval([
        { id: 'seed-a', deleted: false },
        { id: 'seed-b', deleted: true },
        { id: 'seed-c', deleted: false },
      ]),
    ).toEqual(['seed-a', 'seed-c']);
  });

  it('id y etiqueta', () => {
    expect(seedProposalId('d02-sensoji')).toBe('seed-d02-sensoji');
    expect(SEED_LABEL).toBe('Del itinerario de ejemplo');
  });
});
