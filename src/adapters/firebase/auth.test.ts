// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/subscription';
import { toAuthError } from './auth';

/** T-012: los errores de Firebase Auth salen como DataError con códigos que la UI sabe explicar. */
function sdkError(code: string) {
  return Object.assign(new Error('mensaje del SDK'), { name: 'FirebaseError', code });
}

describe('toAuthError', () => {
  it.each([
    ['auth/network-request-failed', 'unavailable'],
    ['auth/too-many-requests', 'resource-exhausted'],
    ['auth/invalid-email', 'invalid-argument'],
    ['auth/invalid-action-code', 'invalid-argument'],
    ['auth/expired-action-code', 'invalid-argument'],
    ['auth/unauthorized-domain', 'permission-denied'],
    ['auth/popup-closed-by-user', 'unknown'],
  ] as const)('"%s" → "%s"', (sdkCode, expected) => {
    const err = toAuthError(sdkError(sdkCode));
    expect(err).toBeInstanceOf(DataError);
    expect(err.code).toBe(expected);
    expect(err.message).toBe('mensaje del SDK');
  });

  it('un error sin código queda como "unknown"', () => {
    expect(toAuthError('se cayó').code).toBe('unknown');
    expect(toAuthError('se cayó').message).toBe('se cayó');
  });
});
