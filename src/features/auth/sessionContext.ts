import { createContext, useContext } from 'react';
import type { DataError, SessionUser } from '@data/index';

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out'; error: DataError | null }
  | { status: 'signed-in'; user: SessionUser };

export interface SessionValue {
  state: SessionState;
  /** Cierra la sesión, borra la caché del teléfono y recarga la app (design §4.2). */
  signOut: () => Promise<void>;
}

export const SessionContext = createContext<SessionValue | null>(null);

/** Sesión actual para cualquier pantalla (el equivalente a observar un `StateFlow` de sesión). */
export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession necesita <SessionProvider> arriba en el árbol.');
  return value;
}

/** Usuario con sesión; solo para pantallas que están detrás de `RequireSession`. */
export function useSessionUser(): SessionUser {
  const { state } = useSession();
  if (state.status !== 'signed-in')
    throw new Error('useSessionUser solo funciona detrás de <RequireSession>.');
  return state.user;
}
