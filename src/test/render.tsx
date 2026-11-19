import { render } from '@testing-library/react';
import axe from 'axe-core';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@app/routes';
import { ToastProvider } from '@ui/components';

/** Monta las rutas reales de la app en memoria, empezando en `path`. */
export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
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
