// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/subscription';
import { toDataError } from './subscribe';

/**
 * T-007: los errores del SDK salen del adaptador como DataError, sin tipos de Firebase.
 * `sdkError` reproduce la forma real que entrega el SDK en el emulador (name FirebaseError + code);
 * el caso real se prueba en tests/integration/firestore-offline.test.ts.
 */
function sdkError(code: string, message = 'mensaje del SDK') {
  return Object.assign(new Error(message), { name: 'FirebaseError', code });
}

describe('toDataError', () => {
  it.each([
    ['permission-denied', 'permission-denied'],
    ['unavailable', 'unavailable'],
    ['not-found', 'not-found'],
    ['resource-exhausted', 'resource-exhausted'],
    ['deadline-exceeded', 'unknown'],
  ] as const)('código del SDK "%s" → "%s"', (sdkCode, expected) => {
    const err = toDataError(sdkError(sdkCode));
    expect(err).toBeInstanceOf(DataError);
    expect(err.code).toBe(expected);
    expect(err.message).toBe('mensaje del SDK');
  });

  it('reconoce el código aunque el error venga de otra copia de la clase', () => {
    const foreign = Object.assign(new Error('Missing or insufficient permissions.'), {
      name: 'FirebaseError',
      code: 'permission-denied',
    });
    expect(toDataError(foreign).code).toBe('permission-denied');
  });

  it('acepta el prefijo "firestore/" de algunos errores', () => {
    expect(toDataError({ code: 'firestore/unavailable' }).code).toBe('unavailable');
  });

  it('cualquier otra cosa es "unknown" y conserva la causa', () => {
    const plain = new Error('se cayó');
    const err = toDataError(plain);
    expect(err.code).toBe('unknown');
    expect(err.message).toBe('se cayó');
    expect(err.cause).toBe(plain);
    expect(toDataError('texto').message).toBe('texto');
    expect(toDataError(null).code).toBe('unknown');
  });
});
