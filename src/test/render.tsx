import { render } from '@testing-library/react';
import axe from 'axe-core';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppContainerProvider } from '@app/AppContainerProvider';
import type { AppContainer } from '@app/container';
import { routes } from '@app/routes';
import type { AuthRepository } from '@data/index';
import { SessionProvider } from '@features/auth';
import { ToastProvider } from '@ui/components';
import { createFakeAuth } from './fakeAuth';

export interface RenderOptions {
  /** Auth falso; por defecto, Ana con sesión iniciada. */
  auth?: AuthRepository;
  onSignedOut?: () => void;
}

/** Monta las rutas reales de la app en memoria, empezando en `path`, con sesión (falsa) disponible. */
export function renderAt(path: string, options: RenderOptions = {}) {
  const auth = options.auth ?? createFakeAuth().auth;
  // Las pantallas que aún no usan datos solo necesitan la sesión.
  const container = { auth } as unknown as AppContainer;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <AppContainerProvider container={container}>
      <SessionProvider onSignedOut={options.onSignedOut ?? (() => undefined)}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </SessionProvider>
    </AppContainerProvider>,
  );
  return { router, ...result };
}

/**
 * Corre axe sobre el documento y devuelve las violaciones legibles.
 * `color-contrast` se desactiva porque jsdom no aplica CSS: el contraste lo cubre tokens.contrast.test.ts.
 */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  const result = await axe.run(root, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map(
    (v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}
