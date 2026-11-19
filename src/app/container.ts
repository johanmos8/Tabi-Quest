import { lazySubscribe, type Repositories } from '@data/index';

/**
 * Contenedor de dependencias (T-007 · design §0: "Hilt → AppContainer"). La UI solo ve `Repositories`
 * (interfaces); qué proveedor hay detrás se decide aquí y en ningún otro lugar (NFR-06b).
 */
export type AppContainer = Repositories;

export type RepositoriesLoader = () => Promise<Repositories>;

/** Carga por defecto: el chunk de Firebase, solo cuando algo lo pide. */
const loadFirebase: RepositoriesLoader = () =>
  import('@adapters/firebase/repositories').then((m) => m.connectFirebase(import.meta.env));

/**
 * Crea el contenedor. Cada método delega en la implementación real cuando termina de cargar;
 * la carga ocurre una sola vez y la comparten todos los repositorios.
 */
export function createAppContainer(load: RepositoriesLoader = loadFirebase): AppContainer {
  let loaded: Promise<Repositories> | null = null;
  const repos = () => (loaded ??= load());

  return {
    rates: {
      subscribe: (callbacks) =>
        lazySubscribe(() => repos().then((r) => r.rates.subscribe.bind(r.rates)), callbacks),
    },
  };
}
