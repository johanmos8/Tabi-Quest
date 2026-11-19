import { onSnapshot, type DocumentReference, type DocumentSnapshot } from 'firebase/firestore';
import {
  DataError,
  type DataErrorCode,
  type SubscribeCallbacks,
  type Unsubscribe,
} from '@data/subscription';

const KNOWN_CODES: ReadonlySet<DataErrorCode> = new Set([
  'permission-denied',
  'unavailable',
  'not-found',
]);

/**
 * Traduce los errores de Firestore a `DataError`, para que nada fuera del adaptador vea tipos del SDK.
 * Lee el `code` del error en vez de usar `instanceof FirestoreError`: según cómo se resuelva el paquete
 * (ESM/CJS) el error puede venir de otra copia de la clase y `instanceof` da falso (visto en el emulador).
 */
export function toDataError(error: unknown): DataError {
  const raw =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code).replace(/^firestore\//, '')
      : '';
  const code: DataErrorCode = KNOWN_CODES.has(raw as DataErrorCode)
    ? (raw as DataErrorCode)
    : 'unknown';
  const message = error instanceof Error ? error.message : String(error);
  return new DataError(code, message, { cause: error });
}

/**
 * Suscribe a un documento y entrega el valor ya convertido por `map` (T-007: "helper subscribe()
 * con desuscripción"). Emite primero desde la caché si existe y luego desde el servidor.
 */
export function subscribeDoc<T>(
  ref: DocumentReference,
  map: (snapshot: DocumentSnapshot) => T,
  callbacks: SubscribeCallbacks<T>,
): Unsubscribe {
  return onSnapshot(
    ref,
    (snapshot) => callbacks.next(map(snapshot)),
    (error) => callbacks.error?.(toDataError(error)),
  );
}
