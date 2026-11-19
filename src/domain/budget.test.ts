import { describe, expect, it } from 'vitest';
import {
  BUDGET_CATEGORIES,
  BUDGET_CATEGORY_LABEL,
  summarizeBudget,
  type BudgetInput,
  type CostItem,
} from './budget';

/**
 * T-058 · PRES-01, PRES-02, PRES-03.1, ITIN-04. Escenario completo: 6 personas, 15 días
 * (Tokio 0–5, Hakone 6, Kioto 7–9, Osaka 10–14; 14 noches de hotel, el Día 15 es la salida).
 * Montos de ejemplo, no precios reales.
 */
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const items: CostItem[] = [
  { id: 'vuelos', category: 'flights', amountJpy: 200_000, basis: 'per-person' },
  // Alojamiento: totales del grupo repartidos por noche.
  {
    id: 'hotel-tokio',
    category: 'lodging',
    amountJpy: 360_000,
    basis: 'group',
    dayIndexes: range(0, 5),
  },
  { id: 'ryokan-hakone', category: 'lodging', amountJpy: 180_000, basis: 'group', dayIndexes: [6] },
  {
    id: 'hotel-kioto',
    category: 'lodging',
    amountJpy: 210_000,
    basis: 'group',
    dayIndexes: range(7, 9),
  },
  {
    id: 'hotel-osaka',
    category: 'lodging',
    amountJpy: 240_000,
    basis: 'group',
    dayIndexes: range(10, 13),
  },
  // Actividades por persona, en su día.
  {
    id: 'shibuya-sky',
    category: 'activities',
    amountJpy: 2_500,
    basis: 'per-person',
    dayIndexes: [2],
  },
  { id: 'teamlab', category: 'activities', amountJpy: 3_800, basis: 'per-person', dayIndexes: [4] },
  { id: 'ghibli', category: 'activities', amountJpy: 1_000, basis: 'per-person', dayIndexes: [4] },
  { id: 'kiyomizu', category: 'activities', amountJpy: 500, basis: 'per-person', dayIndexes: [7] },
  { id: 'usj', category: 'activities', amountJpy: 9_800, basis: 'per-person', dayIndexes: [13] },
  // Sin día.
  { id: 'pase-tren', category: 'transport', amountJpy: 50_000, basis: 'per-person' },
  { id: 'esim', category: 'connectivity', amountJpy: 18_000, basis: 'group' },
  { id: 'seguro', category: 'insurance', amountJpy: 20_000, basis: 'per-person' },
  { id: 'compras', category: 'shopping', amountJpy: 60_000, basis: 'per-person' },
];

const scenario: BudgetInput = {
  memberCount: 6,
  tripDays: 15,
  items,
  dailyAllowances: [{ category: 'food', perPersonPerDayJpy: 5_000 }],
};

describe('summarizeBudget · escenario de 6 personas y 15 días', () => {
  const summary = summarizeBudget(scenario);

  it('totaliza por categoría y por persona (PRES-02.1, 02.2)', () => {
    expect(summary.perPerson.byCategory).toEqual({
      flights: 200_000,
      lodging: 165_000, // 990.000 / 6
      transport: 50_000,
      food: 75_000, // 5.000 × 15
      activities: 17_600,
      shopping: 60_000,
      connectivity: 3_000, // 18.000 / 6
      insurance: 20_000,
      other: 0,
    });
    expect(summary.perPerson.total).toBe(590_600);
    expect(summary.perPerson.totalWithoutFlights).toBe(390_600); // PRES-01.2
  });

  it('totaliza el grupo completo', () => {
    expect(summary.group.byCategory.lodging).toBe(990_000);
    expect(summary.group.byCategory.flights).toBe(1_200_000);
    expect(summary.group.total).toBe(3_543_600);
    expect(summary.group.totalWithoutFlights).toBe(2_343_600);
  });

  it('calcula el costo por persona de cada día (ITIN-04)', () => {
    expect(summary.perDay).toHaveLength(15);
    const day = (i: number) => summary.perDay[i]!;
    // Día 5 (índice 4): hotel Tokio 60.000/6 + teamLab 3.800 + Ghibli 1.000 + comida 5.000
    expect(day(4).perPersonJpy).toBe(19_800);
    expect(day(4).byCategory).toMatchObject({ lodging: 10_000, activities: 4_800, food: 5_000 });
    // Día 7 (índice 6): ryokan 180.000/6 + comida
    expect(day(6).perPersonJpy).toBe(35_000);
    // Día 15 (índice 14): salida, solo comida
    expect(day(14).perPersonJpy).toBe(5_000);
    // Día 8 (índice 7): Kioto 210.000 / 3 noches / 6 = 11.666,67 → 11.667 + Kiyomizu 500 + comida
    expect(day(7).perPersonJpy).toBe(17_167);
    // Vuelos, seguro, compras y conectividad no son de un día. Cada día se redondea al yen, así que
    // la suma de los días puede diferir del total en 1 yen por día como máximo (aquí: +1 por Kioto).
    const sumOfDays = summary.perDay.reduce((s, d) => s + d.perPersonJpy, 0);
    const dayScoped = 165_000 + 17_600 + 75_000;
    expect(Math.abs(sumOfDays - dayScoped)).toBeLessThanOrEqual(summary.perDay.length);
    expect(sumOfDays).toBe(dayScoped + 1);
  });

  it('sin objetivo no hay comparación', () => {
    expect(summary.target).toBeNull();
    expect(summarizeBudget({ ...scenario, targetPerPersonJpy: null }).target).toBeNull();
  });
});

describe('comparación con el objetivo (PRES-02.3, 02.4)', () => {
  it('debajo del objetivo: progreso sin exceso (sin vuelos por defecto, S4)', () => {
    const target = summarizeBudget({ ...scenario, targetPerPersonJpy: 450_000 }).target;
    expect(target).toEqual({
      targetJpy: 450_000,
      estimateJpy: 390_600,
      includesFlights: false,
      differenceJpy: -59_400,
      progress: 390_600 / 450_000,
      over: false,
      topContributors: [],
    });
  });

  it('sobre el objetivo: exceso y las 3 categorías que más aportan, sin vuelos', () => {
    const target = summarizeBudget({ ...scenario, targetPerPersonJpy: 350_000 }).target!;
    expect(target.over).toBe(true);
    expect(target.differenceJpy).toBe(40_600);
    expect(target.progress).toBeCloseTo(1.116, 3);
    expect(target.topContributors).toEqual([
      { category: 'lodging', perPersonJpy: 165_000 },
      { category: 'food', perPersonJpy: 75_000 },
      { category: 'shopping', perPersonJpy: 60_000 },
    ]);
  });

  it('con un objetivo que incluye vuelos, los vuelos cuentan y pueden encabezar los excesos', () => {
    const target = summarizeBudget({
      ...scenario,
      targetPerPersonJpy: 500_000,
      targetIncludesFlights: true,
    }).target!;
    expect(target.estimateJpy).toBe(590_600);
    expect(target.topContributors.map((c) => c.category)).toEqual(['flights', 'lodging', 'food']);
  });

  it('exactamente en el objetivo no es exceso', () => {
    expect(summarizeBudget({ ...scenario, targetPerPersonJpy: 390_600 }).target?.over).toBe(false);
  });

  it('en empate de montos, desempata el orden de las categorías; ignora categorías en cero', () => {
    const target = summarizeBudget({
      memberCount: 1,
      tripDays: 1,
      items: [
        { id: 'a', category: 'shopping', amountJpy: 100, basis: 'per-person' },
        { id: 'b', category: 'food', amountJpy: 100, basis: 'per-person' },
      ],
      targetPerPersonJpy: 50,
    }).target!;
    expect(target.topContributors.map((c) => c.category)).toEqual(['food', 'shopping']);
  });

  it('rechaza objetivos inválidos', () => {
    expect(() => summarizeBudget({ ...scenario, targetPerPersonJpy: 0 })).toThrow('Objetivo');
    expect(() => summarizeBudget({ ...scenario, targetPerPersonJpy: 1.5 })).toThrow(RangeError);
  });
});

describe('redondeo y casos límite', () => {
  it('un costo de grupo que no divide exacto se redondea solo al final', () => {
    const s = summarizeBudget({
      memberCount: 6,
      tripDays: 3,
      items: [
        {
          id: 'taxi',
          category: 'transport',
          amountJpy: 1_000,
          basis: 'group',
          dayIndexes: [0, 1, 2],
        },
      ],
    });
    expect(s.perPerson.byCategory.transport).toBe(167); // 166,67
    expect(s.group.total).toBe(1_000);
    expect(s.perDay.map((d) => d.perPersonJpy)).toEqual([56, 56, 56]); // 55,56 cada uno
  });

  it('sin costos todo es cero', () => {
    const s = summarizeBudget({ memberCount: 6, tripDays: 15, items: [] });
    expect(s.perPerson.total).toBe(0);
    expect(s.perDay.every((d) => d.perPersonJpy === 0)).toBe(true);
  });

  it('dayIndexes vacío equivale a "sin día"', () => {
    const s = summarizeBudget({
      memberCount: 2,
      tripDays: 2,
      items: [{ id: 'x', category: 'other', amountJpy: 100, basis: 'per-person', dayIndexes: [] }],
    });
    expect(s.perPerson.byCategory.other).toBe(100);
    expect(s.perDay.every((d) => d.perPersonJpy === 0)).toBe(true);
  });

  it.each<[string, Partial<BudgetInput>, string | RegExp]>([
    ['cero miembros', { memberCount: 0 }, 'miembros'],
    ['días no enteros', { tripDays: 2.5 }, 'días del viaje'],
    [
      'monto negativo',
      { items: [{ id: 'm', category: 'food', amountJpy: -1, basis: 'group' }] },
      /Monto inválido.*"m"/,
    ],
    [
      'monto con decimales',
      { items: [{ id: 'm', category: 'food', amountJpy: 10.5, basis: 'group' }] },
      'entero en yenes',
    ],
    [
      'día fuera del viaje',
      { items: [{ id: 'h', category: 'lodging', amountJpy: 1, basis: 'group', dayIndexes: [15] }] },
      /Día fuera del viaje en "h": 15/,
    ],
    [
      'días repetidos',
      {
        items: [{ id: 'h', category: 'lodging', amountJpy: 1, basis: 'group', dayIndexes: [1, 1] }],
      },
      'Días repetidos',
    ],
    [
      'monto diario inválido',
      { dailyAllowances: [{ category: 'food', perPersonPerDayJpy: -5 }] },
      'monto diario de food',
    ],
  ])('rechaza %s', (_name, override, message) => {
    expect(() => summarizeBudget({ ...scenario, ...override })).toThrow(message);
  });
});

describe('categorías (PRES-01.1)', () => {
  it('son las 9 del requisito, con nombre en español', () => {
    expect(BUDGET_CATEGORIES).toHaveLength(9);
    expect(BUDGET_CATEGORIES.map((c) => BUDGET_CATEGORY_LABEL[c])).toEqual([
      'Vuelos',
      'Alojamiento',
      'Transporte interno',
      'Comida',
      'Entradas y actividades',
      'Compras',
      'Conectividad',
      'Seguro y trámites',
      'Otros',
    ]);
  });
});
