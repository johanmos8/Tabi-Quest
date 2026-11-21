import { vi } from 'vitest';
import { validateProfile } from '@domain/profile';
import {
  DataError,
  type Profile,
  type ProfileRepository,
  type SubscribeCallbacks,
} from '@data/index';

/** Perfiles en memoria para tests de pantalla. Por defecto Ana ya pasó por el Prólogo. */
export function createFakeProfiles(
  initial: Record<string, Profile> = { ana: { nickname: 'Ana', avatarId: 'sakura' } },
) {
  const store = new Map<string, Profile>(Object.entries(initial));
  const listeners = new Map<string, Set<SubscribeCallbacks<Profile | null>>>();

  const profiles = {
    subscribe: vi.fn<ProfileRepository['subscribe']>((uid, callbacks) => {
      const set = listeners.get(uid) ?? new Set();
      listeners.set(uid, set);
      set.add(callbacks);
      callbacks.next(store.get(uid) ?? null);
      return () => {
        set.delete(callbacks);
      };
    }),
    save: vi.fn<ProfileRepository['save']>((uid, draft) => {
      const result = validateProfile(draft);
      if (!result.ok) return Promise.reject(new DataError('invalid-argument', 'inválido'));
      store.set(uid, result.value);
      listeners.get(uid)?.forEach((l) => l.next(result.value));
      return Promise.resolve({ value: result.value, committed: Promise.resolve() });
    }),
  } satisfies ProfileRepository;

  return { profiles, store };
}
