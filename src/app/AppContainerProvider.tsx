import type { ReactNode } from 'react';
import { AppContainerContext } from './appContainerContext';
import type { AppContainer } from './container';

/** Expone el contenedor a toda la app. Los tests pasan uno falso con repositorios en memoria. */
export function AppContainerProvider({
  container,
  children,
}: {
  container: AppContainer;
  children: ReactNode;
}) {
  return <AppContainerContext value={container}>{children}</AppContainerContext>;
}
