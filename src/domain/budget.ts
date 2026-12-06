/**
 * Presupuesto del viaje (T-058 · PRES-01, PRES-02, PRES-03.1, ITIN-04).
 * Todo en yenes enteros. Las sumas se hacen a nivel de grupo (exactas) y se dividen por persona
 * solo al final, así un costo de grupo de ¥1.000 entre 6 no acumula errores de redondeo.
 */

/** PRES-01.1, en el orden en que se muestran. */
export const BUDGET_CATEGORIES = [
  'flights',
  'lodging',
  'transport',
  'food',
  'activities',
  'shopping',
  'connectivity',
  'insurance',
  'other',
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const BUDGET_CATEGORY_LABEL: Readonly<Record<BudgetCategory, string>> = {
  flights: 'Vuelos',
  lodging: 'Alojamiento',
  transport: 'Transporte interno',
  food: 'Comida',
  activities: 'Entradas y actividades',
  shopping: 'Compras',
  connectivity: 'Conectividad',
  insurance: 'Seguro y trámites',
  other: 'Otros',
};

/** PRES-03.1: "por persona" o "total del grupo" (se divide entre todos; el itinerario es 100 % grupal, D7). */
export type CostBasis = 'per-person' | 'group';

export interface CostItem {
  id: string;
  category: BudgetCategory;
  amountJpy: number;
  basis: CostBasis;
  /**
   * Días del viaje a los que pertenece (0 = Día 1), para el costo por día (ITIN-04). Un hotel de 3 noches
   * lleva 3 índices y se reparte en partes iguales. Vacío o ausente: no es de un día (vuelos, seguro…).
   */
  dayIndexes?: readonly number[];
}

/** Monto estimado manual por persona y por día (PRES-02.1, p. ej. "comida: ¥5.000 por día"). */
export interface DailyAllowance {
  category: BudgetCategory;
  perPersonPerDayJpy: number;
}

export interface BudgetInput {
  memberCount: number;
  tripDays: number;
  items: readonly CostItem[];
  dailyAllowances?: readonly DailyAllowance[];
  /** Objetivo por persona decidido por el grupo (PRES-02.3). */
  targetPerPersonJpy?: number | null;
  /** S4: el objetivo se compara sin vuelos salvo que el grupo diga lo contrario. */
  targetIncludesFlights?: boolean;
}

export type CategoryTotals = Record<BudgetCategory, number>;

export interface Totals {
  byCategory: CategoryTotals;
  total: number;
  /** PRES-01.2 */
  totalWithoutFlights: number;
}

export interface DayCost {
  dayIndex: number;
  perPersonJpy: number;
  byCategory: CategoryTotals;
}

export interface TargetComparison {
  targetJpy: number;
  estimateJpy: number;
  includesFlights: boolean;
  /** Estimado − objetivo: positivo es exceso. */
  differenceJpy: number;
  /** Estimado / objetivo, para la barra de progreso (puede pasar de 1). */
  progress: number;
  over: boolean;
  /** PRES-02.4: las 3 categorías que más aportan, solo cuando hay exceso. */
  topContributors: Array<{ category: BudgetCategory; perPersonJpy: number }>;
}

export interface BudgetSummary {
  perPerson: Totals;
  group: Totals;
  /** ITIN-04: costo por persona de cada día (actividades, traslados, comida, alojamiento de esa noche…). */
  perDay: DayCost[];
  target: TargetComparison | null;
}

export function summarizeBudget(input: BudgetInput): BudgetSummary {
  const { memberCount, tripDays } = input;
  assertCount(memberCount, 'miembros');
  assertCount(tripDays, 'días del viaje');

  const groupByCategory = emptyTotals();
  const groupByDay = Array.from({ length: tripDays }, emptyTotals);

  for (const item of input.items) {
    assertAmount(item.amountJpy, `costo de "${item.id}"`);
    const groupAmount = item.basis === 'group' ? item.amountJpy : item.amountJpy * memberCount;
    groupByCategory[item.category] += groupAmount;

    const days = item.dayIndexes ?? [];
    assertDays(days, tripDays, item.id);
    for (const day of days) groupByDay[day]![item.category] += groupAmount / days.length;
  }

  for (const allowance of input.dailyAllowances ?? []) {
    assertAmount(allowance.perPersonPerDayJpy, `monto diario de ${allowance.category}`);
    const perDayGroup = allowance.perPersonPerDayJpy * memberCount;
    groupByCategory[allowance.category] += perDayGroup * tripDays;
    for (const day of groupByDay) day[allowance.category] += perDayGroup;
  }

  const group = toTotals(groupByCategory, 1);
  const perPerson = toTotals(groupByCategory, memberCount);
  const perDay = groupByDay.map((byCategory, dayIndex) => {
    const perPersonDay = toTotals(byCategory, memberCount);
    return { dayIndex, perPersonJpy: perPersonDay.total, byCategory: perPersonDay.byCategory };
  });

  return { perPerson, group, perDay, target: compareWithTarget(input, perPerson) };
}

function compareWithTarget(input: BudgetInput, perPerson: Totals): TargetComparison | null {
  const target = input.targetPerPersonJpy;
  if (target === undefined || target === null) return null;
  if (!Number.isInteger(target) || target <= 0) {
    throw new RangeError(`Objetivo por persona inválido: ${target}`);
  }
  const includesFlights = input.targetIncludesFlights ?? false;
  const estimateJpy = includesFlights ? perPerson.total : perPerson.totalWithoutFlights;
  const differenceJpy = estimateJpy - target;
  const over = differenceJpy > 0;

  const topContributors = over
    ? BUDGET_CATEGORIES.filter((c) => includesFlights || c !== 'flights')
        .map((category) => ({ category, perPersonJpy: perPerson.byCategory[category] }))
        .filter((c) => c.perPersonJpy > 0)
        .sort(
          (a, b) =>
            b.perPersonJpy - a.perPersonJpy ||
            BUDGET_CATEGORIES.indexOf(a.category) - BUDGET_CATEGORIES.indexOf(b.category),
        )
        .slice(0, 3)
    : [];

  return {
    targetJpy: target,
    estimateJpy,
    includesFlights,
    differenceJpy,
    progress: estimateJpy / target,
    over,
    topContributors,
  };
}

// ---------------------------------------------------------------------------

function emptyTotals(): CategoryTotals {
  return Object.fromEntries(BUDGET_CATEGORIES.map((c) => [c, 0])) as CategoryTotals;
}

/** Divide montos de grupo (posiblemente fraccionarios por días) y redondea al yen al final. */
function toTotals(groupAmounts: CategoryTotals, divisor: number): Totals {
  const byCategory = emptyTotals();
  let sum = 0;
  for (const c of BUDGET_CATEGORIES) {
    byCategory[c] = Math.round(groupAmounts[c] / divisor);
    sum += groupAmounts[c];
  }
  const total = Math.round(sum / divisor);
  return {
    byCategory,
    total,
    totalWithoutFlights: Math.round((sum - groupAmounts.flights) / divisor),
  };
}

function assertCount(value: number, what: string): void {
  if (!Number.isInteger(value) || value < 1)
    throw new RangeError(`Cantidad inválida de ${what}: ${value}`);
}

function assertAmount(value: number, what: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`Monto inválido (${what}): ${value}. Debe ser un entero en yenes.`);
  }
}

function assertDays(days: readonly number[], tripDays: number, id: string): void {
  if (new Set(days).size !== days.length) throw new RangeError(`Días repetidos en "${id}".`);
  for (const day of days) {
    if (!Number.isInteger(day) || day < 0 || day >= tripDays) {
      throw new RangeError(`Día fuera del viaje en "${id}": ${day}`);
    }
  }
}
