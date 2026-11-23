import { describe, expect, it } from 'vitest';
import {
  parseAmountInput,
  effectiveRates,
  formatCop,
  formatJpy,
  formatMoney,
  formatUsd,
  fromJpy,
  toJpy,
  type Rates,
} from './money';

/** T-017 · NFR-09, PRES-05. Tasas de ejemplo con forma realista (1 JPY ≈ 27 COP ≈ 0,0066 USD). */
const NBSP = ' ';
const auto: Rates = { jpyToCop: 27, jpyToUsd: 0.0066, fetchedAt: '2026-11-19T07:00:00Z' };
const rates = { jpyToCop: 27, jpyToUsd: 0.0066 };

describe('effectiveRates (PRES-05.4: la tasa manual gana)', () => {
  it('sin tasa manual usa la automática', () => {
    expect(effectiveRates(auto)).toEqual({
      jpyToCop: 27,
      jpyToUsd: 0.0066,
      source: 'auto',
      fetchedAt: '2026-11-19T07:00:00Z',
    });
  });

  it('la tasa manual reemplaza campo por campo', () => {
    expect(effectiveRates(auto, { jpyToCop: 30 })).toEqual({
      jpyToCop: 30,
      jpyToUsd: 0.0066,
      source: 'manual',
      fetchedAt: '2026-11-19T07:00:00Z',
    });
  });

  it('una tasa manual completa funciona sin automática (offline sin caché)', () => {
    expect(effectiveRates(null, { jpyToCop: 30, jpyToUsd: 0.007 })).toEqual({
      jpyToCop: 30,
      jpyToUsd: 0.007,
      source: 'manual',
      fetchedAt: null,
    });
  });

  it('devuelve null si falta una tasa', () => {
    expect(effectiveRates(undefined)).toBeNull();
    expect(effectiveRates(null, { jpyToCop: 30 })).toBeNull();
  });

  it('un objeto manual vacío no marca la fuente como manual', () => {
    expect(effectiveRates(auto, {})?.source).toBe('auto');
  });

  it('rechaza tasas en cero, negativas o no numéricas', () => {
    expect(() => effectiveRates(auto, { jpyToCop: 0 })).toThrow(RangeError);
    expect(() => effectiveRates({ ...auto, jpyToUsd: -1 })).toThrow(RangeError);
    expect(() => effectiveRates({ ...auto, jpyToCop: Number.NaN })).toThrow(RangeError);
  });
});

describe('toJpy (PLAN-01.5: se guarda en yenes enteros)', () => {
  it('JPY se redondea a entero', () => {
    expect(toJpy(1500, 'JPY', rates)).toBe(1500);
    expect(toJpy(1499.5, 'JPY', rates)).toBe(1500);
    expect(toJpy(1499.49, 'JPY', rates)).toBe(1499);
  });

  it('COP se divide por la tasa', () => {
    expect(toJpy(52_300, 'COP', rates)).toBe(1937); // 1937,03…
    expect(toJpy(27, 'COP', rates)).toBe(1);
    expect(toJpy(13, 'COP', rates)).toBe(0);
    expect(toJpy(13.5, 'COP', rates)).toBe(1); // 0,5 exacto sube
  });

  it('USD se divide por la tasa', () => {
    expect(toJpy(100, 'USD', rates)).toBe(15_152); // 15151,5… → 15152
    expect(toJpy(0.01, 'USD', rates)).toBe(2);
  });

  it('cero es cero en todas las monedas', () => {
    expect(toJpy(0, 'JPY', rates)).toBe(0);
    expect(toJpy(0, 'COP', rates)).toBe(0);
    expect(toJpy(0, 'USD', rates)).toBe(0);
  });

  it('montos grandes no pierden precisión entera', () => {
    expect(toJpy(250_000_000, 'COP', rates)).toBe(9_259_259);
    expect(toJpy(9_007_199_254_740_991, 'JPY', rates)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rechaza costos negativos o no finitos', () => {
    expect(() => toJpy(-1, 'JPY', rates)).toThrow('negativo');
    expect(() => toJpy(Number.POSITIVE_INFINITY, 'COP', rates)).toThrow(RangeError);
    expect(() => toJpy(Number.NaN, 'USD', rates)).toThrow(RangeError);
  });

  it('rechaza una tasa inválida para la moneda pedida', () => {
    expect(() => toJpy(100, 'COP', { jpyToCop: 0, jpyToUsd: 1 })).toThrow('jpyToCop');
    expect(() => toJpy(100, 'USD', { jpyToCop: 1, jpyToUsd: 0 })).toThrow('jpyToUsd');
    expect(toJpy(100, 'JPY', { jpyToCop: 0, jpyToUsd: 0 })).toBe(100);
  });
});

describe('fromJpy (solo para mostrar)', () => {
  it('JPY → COP en enteros', () => {
    expect(fromJpy(1500, 'COP', rates)).toBe(40_500);
    expect(fromJpy(1, 'COP', { jpyToCop: 26.5, jpyToUsd: 1 })).toBe(27);
  });

  it('JPY → USD en centavos', () => {
    expect(fromJpy(1500, 'USD', rates)).toBe(9.9);
    expect(fromJpy(1, 'USD', rates)).toBe(0.01);
    expect(fromJpy(1, 'USD', { jpyToCop: 1, jpyToUsd: 0.004 })).toBe(0); // 0,4 centavos
  });

  it('JPY → JPY redondea', () => {
    expect(fromJpy(10.6, 'JPY', rates)).toBe(11);
  });

  it('acepta negativos (diferencias de presupuesto) sin producir -0', () => {
    expect(fromJpy(-1500, 'COP', rates)).toBe(-40_500);
    expect(Object.is(fromJpy(-0.2, 'JPY', rates), 0)).toBe(true);
  });

  it('rechaza montos no finitos y tasas inválidas', () => {
    expect(() => fromJpy(Number.NaN, 'COP', rates)).toThrow(RangeError);
    expect(() => fromJpy(1, 'COP', { jpyToCop: -2, jpyToUsd: 1 })).toThrow(RangeError);
    expect(() => fromJpy(1, 'USD', { jpyToCop: 1, jpyToUsd: Number.NaN })).toThrow(RangeError);
  });
});

describe('formato (NFR-09)', () => {
  it('formatJpy: ¥ sin decimales y punto de miles', () => {
    expect(formatJpy(1500)).toBe('¥1.500');
    expect(formatJpy(0)).toBe('¥0');
    expect(formatJpy(999)).toBe('¥999');
    expect(formatJpy(1_234_567)).toBe('¥1.234.567');
    expect(formatJpy(1499.5)).toBe('¥1.500');
  });

  it('formatCop: COP, espacio duro y punto de miles', () => {
    expect(formatCop(52_300)).toBe(`COP${NBSP}52.300`);
    expect(formatCop(0)).toBe(`COP${NBSP}0`);
    expect(formatCop(12_000_000)).toBe(`COP${NBSP}12.000.000`);
  });

  it('formatUsd: dos decimales con coma', () => {
    expect(formatUsd(9.9)).toBe(`USD${NBSP}9,90`);
    expect(formatUsd(0)).toBe(`USD${NBSP}0,00`);
    expect(formatUsd(1234.5)).toBe(`USD${NBSP}1.234,50`);
    expect(formatUsd(1.005)).toBe(`USD${NBSP}1,01`); // sin error de coma flotante
    expect(formatUsd(0.004)).toBe(`USD${NBSP}0,00`);
  });

  it('negativos llevan signo y nunca muestran "-0"', () => {
    expect(formatJpy(-1500)).toBe('-¥1.500');
    expect(formatCop(-52_300)).toBe(`-COP${NBSP}52.300`);
    expect(formatUsd(-9.9)).toBe(`-USD${NBSP}9,90`);
    expect(formatJpy(-0.4)).toBe('¥0');
    expect(formatUsd(-0.001)).toBe(`USD${NBSP}0,00`);
  });

  it('montos grandes se agrupan bien', () => {
    expect(formatJpy(Number.MAX_SAFE_INTEGER)).toBe('¥9.007.199.254.740.991');
  });

  it('rechaza valores no finitos', () => {
    expect(() => formatJpy(Number.NaN)).toThrow(RangeError);
    expect(() => formatUsd(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('formatMoney despacha por moneda', () => {
    expect(formatMoney(1500, 'JPY')).toBe('¥1.500');
    expect(formatMoney(52_300, 'COP')).toBe(`COP${NBSP}52.300`);
    expect(formatMoney(9.9, 'USD')).toBe(`USD${NBSP}9,90`);
  });
});

describe('parseAmountInput (PLAN-01.5: lo que escribe la persona)', () => {
  it.each<[string, 'JPY' | 'COP' | 'USD', number | null]>([
    ['', 'JPY', null],
    ['   ', 'COP', null],
    ['1500', 'JPY', 1500],
    ['1.500', 'JPY', 1500],
    ['1,500', 'JPY', 1500],
    ['1 500', 'JPY', 1500],
    ['¥2.000', 'JPY', 2000],
    ['1.250.000', 'COP', 1250000],
    ['COP 52.300', 'COP', 52300],
    ['12,50', 'USD', 12.5],
    ['12.5', 'USD', 12.5],
    ['$1.234,56', 'USD', 1234.56],
    ['1.500', 'USD', 1500],
    ['0', 'JPY', 0],
  ])('"%s" en %s → %s', (raw, currency, expected) => {
    expect(parseAmountInput(raw, currency)).toBe(expected);
  });

  it.each<[string, 'JPY' | 'COP' | 'USD']>([
    ['12,5', 'JPY'],
    ['abc', 'JPY'],
    ['-300', 'COP'],
    ['1.50.0', 'COP'],
    ['12..5', 'USD'],
    ['1e5', 'JPY'],
  ])('"%s" en %s es inválido', (raw, currency) => {
    expect(parseAmountInput(raw, currency)).toBeNaN();
  });
});
