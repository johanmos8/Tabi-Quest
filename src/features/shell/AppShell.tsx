import { Outlet } from 'react-router';
import { OfflineBanner } from '@app/OfflineBanner';
import { BottomNav } from './BottomNav';
import { Fab } from './Fab';

/**
 * Marco de la Etapa 1 · Capítulo 0 (T-010, design §9): contenido, botón flotante y barra inferior.
 * Respeta las safe areas del iPhone (notch arriba, barra de inicio abajo, laterales en horizontal).
 */
export function AppShell() {
  return (
    <div className="min-h-dvh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3 focus:font-bold"
      >
        Saltar al contenido
      </a>
      <div className="pt-[env(safe-area-inset-top)]">
        <OfflineBanner />
      </div>
      <main
        id="contenido"
        tabIndex={-1}
        className="mx-auto max-w-md px-4 pt-4 pb-[calc(9rem+env(safe-area-inset-bottom))] focus:outline-none"
      >
        <Outlet />
        {/* Dentro de <main> para que quede en una región (axe); es `fixed`, no ocupa espacio. */}
        <Fab />
      </main>
      <BottomNav />
    </div>
  );
}
