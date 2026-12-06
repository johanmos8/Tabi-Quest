import {
  getDocFromCache,
  onSnapshot,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  DataError,
  type DataErrorCode,
  type SubscribeCallbacks,
  type Unsubscribe,
  type WriteResult,
} from '@data/subscription';

const KNOWN_CODES: ReadonlySet<DataErrorCode> = new Set([
  'permission-denied',
  'unavailable',
  'not-found',
  'invalid-argument',
  'resource-exhausted',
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

/**
 * Suscribe a una consulta y entrega la lista convertida; `map` devuelve null para descartar documentos
 * mal formados en vez de romper la pantalla.
 */
export function subscribeQuery<T>(
  query: Query<DocumentData>,
  map: (snapshot: QueryDocumentSnapshot) => T | null,
  callbacks: SubscribeCallbacks<T[]>,
): Unsubscribe {
  return onSnapshot(
    query,
    (snapshot) => callbacks.next(snapshot.docs.map(map).filter((item): item is T => item !== null)),
    (error) => callbacks.error?.(toDataError(error)),
  );
}

/**
 * Envuelve la promesa de confirmación del servidor: traduce el error a `DataError` y la marca como
 * manejada, para que una escritura que nadie espera no genere "unhandled rejection". Quien sí la espera
 * recibe el rechazo igual.
 */
export function writeResult<T>(value: T, commit: Promise<void>): WriteResult<T> {
  const committed = commit.catch((error: unknown) => {
    throw toDataError(error);
  });
  committed.catch(() => {});
  return { value, committed };
}

/**
 * Espera a que una escritura recién emitida quede aplicada en la caché local, incluida IndexedDB. Firestore
 * procesa sus operaciones en orden, así que una lectura de caché pedida después de la escritura termina
 * cuando la escritura ya se guardó. Sin esto, `value` llegaba antes y, si la app se cerraba o recargaba en
 * ese instante, la escritura se perdía (lo destapó el E2E de T-014 en WebKit). Funciona sin red.
 */
export async function localWriteApplied(ref: DocumentReference): Promise<void> {
  await getDocFromCache(ref).catch(() => undefined);
}

/**
 * Escritura idempotente (T-025): si el servidor la rechaza por permisos, se relee y, si lo que se quería
 * ya está hecho (otra persona lo escribió primero, por ejemplo dos clientes que asientan la misma
 * aprobación), se da por buena. Si no está hecho, el error sigue su curso.
 */
export function idempotentCommit(
  commit: Promise<void>,
  alreadyDone: () => Promise<boolean>,
): Promise<void> {
  return commit.catch(async (error: unknown) => {
    if (
      toDataError(error).code === 'permission-denied' &&
      (await alreadyDone().catch(() => false))
    ) {
      return;
    }
    throw error;
  });
}

/** Lo que el servidor guardó, con las marcas de tiempo pendientes estimadas mientras no hay red. */
export const ESTIMATE = { serverTimestamps: 'estimate' } as const;
