import { useEffect, useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { DataError, Profile } from '@data/index';

export type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: Profile | null }
  | { status: 'error'; error: DataError };

/** Perfil del usuario con sesión (T-013). Sin red, sale de la caché local apenas se guardó. */
export function useMyProfile(uid: string): ProfileState {
  const { profiles } = useAppContainer();
  const [entry, setEntry] = useState<{ uid: string; state: ProfileState } | null>(null);

  useEffect(
    () =>
      profiles.subscribe(uid, {
        next: (profile) => setEntry({ uid, state: { status: 'ready', profile } }),
        error: (error) => setEntry({ uid, state: { status: 'error', error } }),
      }),
    [profiles, uid],
  );

  // Si cambió el usuario, lo anterior ya no vale: se espera la primera emisión del nuevo.
  return entry?.uid === uid ? entry.state : { status: 'loading' };
}
