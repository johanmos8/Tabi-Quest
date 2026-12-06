// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { parseRates } from './rates';
import { DataError, lazySubscribe, type SubscribeFn } from './subscription';

/** T-007: contrato de suscripción y validación del documento de tasas. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('lazySubscribe', () => {
  it('se suscribe al terminar la carga y cancela la suscripción interna', async () => {
    const inner = vi.fn();
    const subscribe: SubscribeFn<number> = vi.fn((cb) => {
      cb.next(42);
      return inner;
    });
    const next = vi.fn();

    const unsubscribe = lazySubscribe(() => Promise.resolve(subscribe), { next });
    expect(next).not.toHaveBeenCalled();
    await flush();
    expect(next).toHaveBeenCalledWith(42);

    unsubscribe();
    expect(inner).toHaveBeenCalledOnce();
    unsubscribe(); // idempotente
    expect(inner).toHaveBeenCalledOnce();
  });

  it('si se cancela antes de cargar, nunca se suscribe', async () => {
    const subscribe = vi.fn(() => () => {});
    const unsubscribe = lazySubscribe(() => Promise.resolve(subscribe), { next: vi.fn() });
    unsubscribe();
    await flush();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('si la carga falla, avisa con DataError "unavailable"', async () => {
    const error = vi.fn();
    lazySubscribe(() => Promise.reject(new Error('sin red')), { next: vi.fn(), error });
    await flush();
    expect(error).toHaveBeenCalledOnce();
    const err = error.mock.calls[0]![0] as DataError;
    expect(err).toBeInstanceOf(DataError);
    expect(err.code).toBe('unavailable');
    expect((err.cause as Error).message).toBe('sin red');
  });

  it('si la carga falla después de cancelar, no avisa; y sin callback de error no explota', async () => {
    const error = vi.fn();
    lazySubscribe(() => Promise.reject(new Error('x')), { next: vi.fn(), error })();
    lazySubscribe(() => Promise.reject(new Error('y')), { next: vi.fn() });
    await flush();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('DataError', () => {
  it('conserva código, mensaje y nombre', () => {
    const err = new DataError('permission-denied', 'No eres miembro del grupo.');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('DataError');
    expect(err.code).toBe('permission-denied');
    expect(err.message).toBe('No eres miembro del grupo.');
  });
});

describe('parseRates', () => {
  const ok = { jpyToCop: 27, jpyToUsd: 0.0066, fetchedAt: '2026-11-19T07:00:00Z' };

  it('acepta un documento válido con fecha ISO', () => {
    expect(parseRates(ok)).toEqual(ok);
  });

  it('acepta un Timestamp de Firestore (objeto con toDate)', () => {
    const fetchedAt = { toDate: () => new Date('2026-11-19T07:00:00Z') };
    expect(parseRates({ ...ok, fetchedAt })).toEqual({
      ...ok,
      fetchedAt: '2026-11-19T07:00:00.000Z',
    });
  });

  it.each([
    ['undefined (documento inexistente)', undefined],
    ['null', null],
    ['un texto', 'tasas'],
    ['sin jpyToCop', { ...ok, jpyToCop: undefined }],
    ['jpyToCop en cero', { ...ok, jpyToCop: 0 }],
    ['jpyToUsd negativo', { ...ok, jpyToUsd: -1 }],
    ['jpyToCop como texto', { ...ok, jpyToCop: '27' }],
    ['jpyToUsd infinito', { ...ok, jpyToUsd: Number.POSITIVE_INFINITY }],
    ['sin fecha', { ...ok, fetchedAt: undefined }],
    ['fecha inválida', { ...ok, fetchedAt: 'ayer' }],
    ['toDate que no devuelve Date', { ...ok, fetchedAt: { toDate: () => 'ayer' } }],
    ['toDate con fecha inválida', { ...ok, fetchedAt: { toDate: () => new Date('x') } }],
    ['fecha numérica', { ...ok, fetchedAt: 1_700_000_000 }],
  ])('rechaza %s', (_case, data) => {
    expect(parseRates(data)).toBeNull();
  });
});
