import { vi } from 'vitest';
import { validateProfile, type ProfileFields } from '@domain/profile';
import {
  DataError,
  type Profile,
  type ProfileRepository,
  type SubscribeCallbacks,
} from '@data/index';

type Seed = ProfileFields & { activeGroupId?: string | null };

/** Perfiles en memoria para tests de pantalla. Por defecto Ana ya pasó por el Prólogo y no tiene grupo. */
export function createFakeProfiles(
  initial: Record<string, Seed> = { ana: { nickname: 'Ana', avatarId: 'sakura' } },
) {
  const store = new Map<string, Profile>(
    Object.entries(initial).map(([uid, p]) => [uid, { activeGroupId: null, ...p }]),
  );
  const listeners = new Map<string, Set<SubscribeCallbacks<Profile | null>>>();
  const emit = (uid: string) => listeners.get(uid)?.forEach((l) => l.next(store.get(uid) ?? null));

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
      store.set(uid, { activeGroupId: store.get(uid)?.activeGroupId ?? null, ...result.value });
      emit(uid);
      return Promise.resolve({ value: result.value, committed: Promise.resolve() });
    }),
    setActiveGroup: vi.fn<ProfileRepository['setActiveGroup']>((uid, groupId) => {
      const current = store.get(uid);
      if (current) store.set(uid, { ...current, activeGroupId: groupId });
      emit(uid);
      return Promise.resolve({ value: undefined, committed: Promise.resolve() });
    }),
  } satisfies ProfileRepository;

  return { profiles, store };
}
