/**
 * Moneda y formato (T-017 · NFR-09, PRES-05, ADR-010).
 * Regla de oro: todo monto se guarda como **entero en JPY**; COP y USD solo se calculan para mostrar.
 */

export type Currency = 'JPY' | 'COP' | 'USD';

/** Tasas automáticas tal como las escribe el job diario en `meta/rates`. */
export interface Rates {
  /** Pesos colombianos por 1 yen. */
  jpyToCop: number;
  /** Dólares por 1 yen. */
  jpyToUsd: number;
  /** ISO 8601 de la última actualización. */
  fetchedAt: string;
}

/** Tasa manual de planeación del organizador (`trip.planningRate`, PRES-05.4). Cada campo es opcional. */
export interface PlanningRate {
  jpyToCop?: number;
  jpyToUsd?: number;
}

export interface EffectiveRates {
  jpyToCop: number;
  jpyToUsd: number;
  /** `manual` si alguna tasa viene del organizador. */
  source: 'auto' | 'manual';
  /** Fecha de la tasa automática, para mostrarla junto a la conversión (PRES-05.2). */
  fetchedAt: string | null;
}

/**
 * Combina la tasa automática con la manual: la manual gana campo por campo (PRES-05.4).
 * Devuelve null si falta alguna tasa y no hay cómo completarla.
 */
export function effectiveRates(
  auto: Rates | null | undefined,
  manual?: PlanningRate | null,
): EffectiveRates | null {
  const jpyToCop = manual?.jpyToCop ?? auto?.jpyToCop;
  const jpyToUsd = manual?.jpyToUsd ?? auto?.jpyToUsd;
  if (jpyToCop === undefined || jpyToUsd === undefined) return null;
  assertRate(jpyToCop, 'jpyToCop');
  assertRate(jpyToUsd, 'jpyToUsd');
  const usesManual = manual?.jpyToCop !== undefined || manual?.jpyToUsd !== undefined;
  return {
    jpyToCop,
    jpyToUsd,
    source: usesManual ? 'manual' : 'auto',
    fetchedAt: auto?.fetchedAt ?? null,
  };
}

/** Convierte un monto ingresado en cualquier moneda a yenes enteros (PLAN-01.5). */
export function toJpy(
  amount: number,
  currency: Currency,
  rates: Pick<EffectiveRates, 'jpyToCop' | 'jpyToUsd'>,
): number {
  assertAmount(amount);
  switch (currency) {
    case 'JPY':
      return roundHalfAwayFromZero(amount);
    case 'COP':
      assertRate(rates.jpyToCop, 'jpyToCop');
      return roundHalfAwayFromZero(amount / rates.jpyToCop);
    case 'USD':
      assertRate(rates.jpyToUsd, 'jpyToUsd');
      return roundHalfAwayFromZero(amount / rates.jpyToUsd);
  }
}

/** Convierte yenes a otra moneda para mostrar: COP y JPY en enteros, USD en centavos. */
export function fromJpy(
  jpy: number,
  currency: Currency,
  rates: Pick<EffectiveRates, 'jpyToCop' | 'jpyToUsd'>,
): number {
  assertFinite(jpy);
  switch (currency) {
    case 'JPY':
      return roundHalfAwayFromZero(jpy);
    case 'COP':
      assertRate(rates.jpyToCop, 'jpyToCop');
      return roundHalfAwayFromZero(jpy * rates.jpyToCop);
    case 'USD':
      assertRate(rates.jpyToUsd, 'jpyToUsd');
      return roundHalfAwayFromZero(jpy * rates.jpyToUsd * 100) / 100;
  }
}

const NBSP = ' ';

/** ¥1.500 — sin decimales, punto de miles (NFR-09). */
export function formatJpy(jpy: number): string {
  const { sign, int } = splitRounded(jpy, 0);
  return `${sign}¥${groupThousands(int)}`;
}

/** COP 52.300 — sin decimales, punto de miles (NFR-09). Espacio duro para que no se parta la línea. */
export function formatCop(cop: number): string {
  const { sign, int } = splitRounded(cop, 0);
  return `${sign}COP${NBSP}${groupThousands(int)}`;
}

/** USD 1.234,50 — dos decimales con coma, punto de miles (NFR-09). */
export function formatUsd(usd: number): string {
  const { sign, int, frac } = splitRounded(usd, 2);
  return `${sign}USD${NBSP}${groupThousands(int)},${frac}`;
}

export function formatMoney(amount: number, currency: Currency): string {
  switch (currency) {
    case 'JPY':
      return formatJpy(amount);
    case 'COP':
      return formatCop(amount);
    case 'USD':
      return formatUsd(amount);
  }
}

/**
 * Lee un monto escrito a mano (PLAN-01.5): "1.500", "1 500", "15000"; en USD también "12,50" o "12.50".
 * Formato colombiano: el punto separa miles y la coma, decimales. Para no confundir "1.500" (mil
 * quinientos) con 1,5, un punto o coma seguido de exactamente 3 dígitos se toma como separador de miles;
 * solo USD admite decimales (1 o 2 dígitos tras el último separador). Vacío → null; inválido → NaN.
 */
export function parseAmountInput(raw: string, currency: Currency): number | null {
  const text = raw
    .trim()
    .replace(/[\s\u00a0]/g, '')
    .replace(/^(¥|\$|COP|USD|JPY)/i, '');
  if (text === '') return null;
  if (!/^\d[\d.,]*$/.test(text)) return Number.NaN;

  const decimal = /[.,](\d{1,2})$/.exec(text);
  if (decimal && currency !== 'USD') return Number.NaN;
  const intPart = decimal ? text.slice(0, decimal.index) : text;
  // Los grupos de miles tienen exactamente 3 dígitos.
  if (!/^\d{1,3}([.,]\d{3})*$/.test(intPart) && !/^\d+$/.test(intPart)) return Number.NaN;
  const int = Number(intPart.replace(/[.,]/g, ''));
  return decimal ? int + Number(`0.${decimal[1]}`) : int;
}

// ---------------------------------------------------------------------------

/** Redondeo comercial (0,5 se aleja del cero), simétrico para negativos y sin "-0". */
function roundHalfAwayFromZero(value: number): number {
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Separa signo, parte entera y decimales de un número redondeado a `decimals`.
 * Trabaja con enteros escalados para evitar errores de coma flotante (p. ej. 1.005).
 */
function splitRounded(value: number, decimals: 0 | 2): { sign: string; int: string; frac: string } {
  assertFinite(value);
  const factor = 10 ** decimals;
  const raw = Math.abs(value) * factor;
  // Los enteros exactos se usan tal cual: toPrecision(15) recortaría montos de 16 dígitos.
  const scaled = Number.isSafeInteger(raw) ? raw : Math.round(Number(raw.toPrecision(15)));
  const sign = value < 0 && scaled !== 0 ? '-' : '';
  const int = String(Math.floor(scaled / factor));
  const frac = decimals === 0 ? '' : String(scaled % factor).padStart(decimals, '0');
  return { sign, int, frac };
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function assertFinite(value: number): void {
  if (!Number.isFinite(value)) throw new RangeError(`Monto inválido: ${value}`);
}

function assertAmount(amount: number): void {
  assertFinite(amount);
  if (amount < 0) throw new RangeError(`Un costo no puede ser negativo: ${amount}`);
}

function assertRate(rate: number, name: string): void {
  if (!Number.isFinite(rate) || rate <= 0) throw new RangeError(`Tasa inválida (${name}): ${rate}`);
}
