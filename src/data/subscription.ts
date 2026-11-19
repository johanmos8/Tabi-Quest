/**
 * Contrato de suscripción de todos los repositorios (T-007, design §0: "Repository + Flow").
 * Equivale a un Flow de Kotlin: `subscribe` empieza a emitir y devuelve la función para cancelar.
 */

export type Unsubscribe = () => void;

export type DataErrorCode = 'permission-denied' | 'unavailable' | 'not-found' | 'unknown';

/** Error de datos sin tipos del proveedor: la UI decide qué mostrar según `code`. */
export class DataError extends Error {
  readonly code: DataErrorCode;

  constructor(code: DataErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DataError';
    this.code = code;
  }
}

export interface SubscribeCallbacks<T> {
  next: (value: T) => void;
  error?: (error: DataError) => void;
}

export type SubscribeFn<T> = (callbacks: SubscribeCallbacks<T>) => Unsubscribe;

/**
 * Suscribe a algo que se carga de forma asíncrona (p. ej. el SDK de Firebase, que va en un chunk aparte
 * para no inflar el JS inicial, NFR-03). Devuelve `Unsubscribe` de inmediato; si se cancela antes de que
 * termine la carga, nunca se suscribe. Si la carga falla, avisa por `error` con código `unavailable`.
 */
export function lazySubscribe<T>(
  load: () => Promise<SubscribeFn<T>>,
  callbacks: SubscribeCallbacks<T>,
): Unsubscribe {
  let cancelled = false;
  let inner: Unsubscribe | null = null;

  load().then(
    (subscribe) => {
      if (cancelled) return;
      inner = subscribe(callbacks);
    },
    (cause: unknown) => {
      if (cancelled) return;
      callbacks.error?.(
        new DataError('unavailable', 'No se pudo cargar la capa de datos.', { cause }),
      );
    },
  );

  return () => {
    cancelled = true;
    inner?.();
    inner = null;
  };
}
