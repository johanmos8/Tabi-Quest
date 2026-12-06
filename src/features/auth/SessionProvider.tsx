import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import { SessionContext, type SessionState } from './sessionContext';
import { clearPendingEmail } from './pendingEmail';

/** Tras cerrar sesión la capa de datos queda cerrada (se borró la caché): se vuelve a cargar la app. */
const reloadHome = () => window.location.assign('/');

/** Escucha la sesión (T-012 · ACC-03.2) y la expone con `useSession`. */
export function SessionProvider({
  children,
  onSignedOut = reloadHome,
}: {
  children: ReactNode;
  /** Qué hacer después de cerrar sesión. Los tests lo reemplazan porque jsdom no navega. */
  onSignedOut?: () => void;
}) {
  const { auth } = useAppContainer();
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(
    () =>
      auth.subscribe({
        next: (user) =>
          setState(user ? { status: 'signed-in', user } : { status: 'signed-out', error: null }),
        error: (error) => setState({ status: 'signed-out', error }),
      }),
    [auth],
  );

  const signOut = useCallback(async () => {
    await auth.signOut();
    clearPendingEmail();
    onSignedOut();
  }, [auth, onSignedOut]);

  const value = useMemo(() => ({ state, signOut }), [state, signOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}
