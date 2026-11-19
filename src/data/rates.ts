import type { Rates } from '@domain/money';
import type { SubscribeCallbacks, Unsubscribe } from './subscription';

/**
 * Tasas de cambio automáticas (`meta/rates`, ADR-010). Las escribe el job diario (T-018);
 * la app solo las lee, y quedan en la caché offline (PRES-05.3).
 */
export interface RatesRepository {
  /** Emite `null` si el documento no existe o viene mal formado. */
  subscribe(callbacks: SubscribeCallbacks<Rates | null>): Unsubscribe;
}

/** Valida el documento tal como llega de la base de datos. Nunca confía en su forma. */
export function parseRates(data: unknown): Rates | null {
  if (typeof data !== 'object' || data === null) return null;
  const { jpyToCop, jpyToUsd, fetchedAt } = data as Record<string, unknown>;
  if (!isPositive(jpyToCop) || !isPositive(jpyToUsd)) return null;
  const iso = toIso(fetchedAt);
  if (!iso) return null;
  return { jpyToCop, jpyToUsd, fetchedAt: iso };
}

function isPositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Acepta ISO string o un Timestamp de Firestore (cualquier objeto con `toDate()`). */
function toIso(value: unknown): string | null {
  if (typeof value === 'string') return Number.isNaN(Date.parse(value)) ? null : value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const date = (value as { toDate: () => unknown }).toDate();
    if (date instanceof Date && !Number.isNaN(date.getTime())) return date.toISOString();
  }
  return null;
}
