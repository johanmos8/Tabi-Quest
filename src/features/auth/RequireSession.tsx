import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Hanko } from '@ui/components';
import { useSession } from './sessionContext';

/** Adónde volver después del login. */
export interface LoginState {
  from?: string;
}

/** Pantalla breve mientras Firebase dice si hay sesión (suele ser instantáneo: viene de IndexedDB). */
export function SessionSplash() {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="flex min-h-dvh items-center justify-center motion-safe:animate-pulse"
    >
      <Hanko char="旅" size="lg" tone="muted" />
    </div>
  );
}

/** Deja pasar solo con sesión; si no, manda al login y recuerda adónde iba. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const location = useLocation();

  if (state.status === 'loading') return <SessionSplash />;
  if (state.status === 'signed-out') {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from } satisfies LoginState} />;
  }
  return children;
}
