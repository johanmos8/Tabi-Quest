import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { SessionSplash, useSessionUser, type LoginState } from '@features/auth';
import { Button, EmptyState, Hanko } from '@ui/components';
import { useMyProfile } from './useMyProfile';

/**
 * Deja pasar solo si la persona ya pasó por el Prólogo (T-013 · ACC-03.3); si no, la manda ahí y
 * recuerda adónde iba. Va dentro de `RequireSession`.
 */
export function RequireProfile({ children }: { children: ReactNode }) {
  const user = useSessionUser();
  const state = useMyProfile(user.uid);
  const location = useLocation();

  if (state.status === 'loading') return <SessionSplash />;
  if (state.status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
        <EmptyState
          illustration={<Hanko char="迷" size="lg" tone="muted" />}
          title="No pudimos cargar tu perfil"
          description="Revisa la conexión y vuelve a intentarlo."
          action={<Button onClick={() => window.location.reload()}>Reintentar</Button>}
        />
      </main>
    );
  }
  if (!state.profile) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/onboarding" replace state={{ from } satisfies LoginState} />;
  }
  return children;
}
