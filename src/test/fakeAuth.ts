import { vi } from 'vitest';
import type { AuthRepository, DataError, SessionUser, SubscribeCallbacks } from '@data/index';

export const ANA: SessionUser = { uid: 'ana', email: 'ana@gmail.com', displayName: 'Ana' };

/** Enlace que el auth falso reconoce como enlace de inicio de sesión. */
export const FAKE_LINK = 'https://tabi-quest.web.app/login?mode=signIn&oobCode=abc';

/**
 * AuthRepository en memoria para tests de pantalla. `emit` cambia la sesión como lo haría Firebase;
 * `completeEmailLink` inicia sesión con el correo dado.
 */
export function createFakeAuth(initial: SessionUser | null | 'loading' = ANA) {
  const listeners = new Set<SubscribeCallbacks<SessionUser | null>>();
  let current = initial;

  const emit = (user: SessionUser | null) => {
    current = user;
    listeners.forEach((l) => l.next(user));
  };
  const fail = (error: DataError) => listeners.forEach((l) => l.error?.(error));

  const auth = {
    subscribe: vi.fn((callbacks: SubscribeCallbacks<SessionUser | null>) => {
      listeners.add(callbacks);
      if (current !== 'loading') callbacks.next(current);
      return () => listeners.delete(callbacks);
    }),
    signInWithGoogle: vi.fn(() => Promise.resolve()),
    sendEmailLink: vi.fn<AuthRepository['sendEmailLink']>(() => Promise.resolve()),
    isEmailLink: vi.fn((url: string) => Promise.resolve(url.includes('oobCode='))),
    completeEmailLink: vi.fn<AuthRepository['completeEmailLink']>((email) => {
      const user = { uid: `uid-${email}`, email, displayName: null };
      emit(user);
      return Promise.resolve(user);
    }),
    signOut: vi.fn(() => {
      emit(null);
      return Promise.resolve();
    }),
  } satisfies AuthRepository;

  return { auth, emit, fail };
}
