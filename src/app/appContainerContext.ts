import { createContext, useContext } from 'react';
import type { AppContainer } from './container';

export const AppContainerContext = createContext<AppContainer | null>(null);

/** Repositorios para los hooks de features (el equivalente a inyectar en un ViewModel). */
export function useAppContainer(): AppContainer {
  const container = useContext(AppContainerContext);
  if (!container)
    throw new Error('useAppContainer necesita <AppContainerProvider> arriba en el árbol.');
  return container;
}
