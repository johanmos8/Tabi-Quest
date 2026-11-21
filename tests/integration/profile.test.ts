import { deleteApp } from 'firebase/app';
import { signInAnonymously } from 'firebase/auth';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { afterAll, describe, expect, it } from 'vitest';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import type { Profile, Repositories, SubscribeCallbacks } from '../../src/data/index';
import { DataError } from '../../src/data/subscription';

/**
 * T-013 de punta a punta: ProfileRepository contra las REGLAS REALES con usuarios anónimos del emulador
 * de Auth, incluido guardar sin red (design §5.1).
 */
const PROJECT_ID = 'demo-tabi-quest-profile-repo';
const host = process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] ?? '127.0.0.1';
const clients: FirebaseServices[] = [];

async function player(
  name: string,
): Promise<{ uid: string; repos: Repositories; services: FirebaseServices }> {
  const services = initFirebase(
    readFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: PROJECT_ID, VITE_FIREBASE_EMULATOR_HOST: host }),
    { persistence: false, appName: `profile-${name}` },
  );
  clients.push(services);
  const { user } = await signInAnonymously(services.auth);
  return { uid: user.uid, repos: createFirebaseRepositories(services), services };
}

function waitFor<T>(
  subscribe: (cb: SubscribeCallbacks<T>) => () => void,
  predicate: (value: T) => boolean,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = subscribe({
      next: (value) => {
        if (predicate(value)) {
          setTimeout(() => stop());
          resolve(value);
        }
      },
      error: reject,
    });
  });
}

afterAll(async () => {
  await Promise.all(clients.map((c) => deleteApp(c.app).catch(() => undefined)));
});

describe('perfil (users/{uid})', () => {
  it('sin perfil emite null; al guardar emite apodo y avatar', async () => {
    const ana = await player('ana');
    expect(
      await waitFor<Profile | null>(
        (cb) => ana.repos.profiles.subscribe(ana.uid, cb),
        () => true,
      ),
    ).toBeNull();

    const { value, committed } = await ana.repos.profiles.save(ana.uid, {
      nickname: '  Ana  ',
      avatarId: 'sakura',
    });
    expect(value).toEqual({ nickname: 'Ana', avatarId: 'sakura' });
    await committed;
    expect(
      await waitFor<Profile | null>(
        (cb) => ana.repos.profiles.subscribe(ana.uid, cb),
        (p) => p !== null,
      ),
    ).toEqual({ nickname: 'Ana', avatarId: 'sakura' });

    // Cambiar el avatar después también pasa las reglas (merge sobre el documento existente).
    await (
      await ana.repos.profiles.save(ana.uid, { nickname: 'Ana', avatarId: 'nami' })
    ).committed;
  });

  it('sin red se guarda en la caché local y sube al reconectar', async () => {
    const beto = await player('beto');
    await disableNetwork(beto.services.db);

    const { value, committed } = await beto.repos.profiles.save(beto.uid, {
      nickname: 'Beto',
      avatarId: 'yama',
    });
    expect(value.avatarId).toBe('yama');
    expect(
      await waitFor<Profile | null>(
        (cb) => beto.repos.profiles.subscribe(beto.uid, cb),
        (p) => p !== null,
      ),
    ).toEqual({ nickname: 'Beto', avatarId: 'yama' });

    await enableNetwork(beto.services.db);
    await expect(committed).resolves.toBeUndefined();
  });

  it('nadie lee el perfil de otro', async () => {
    const carla = await player('carla');
    const dani = await player('dani');
    await (
      await carla.repos.profiles.save(carla.uid, { nickname: 'Carla', avatarId: 'sol' })
    ).committed;

    const error = await new Promise<DataError>((resolve) => {
      dani.repos.profiles.subscribe(carla.uid, { next: () => undefined, error: resolve });
    });
    expect(error.code).toBe('permission-denied');
  });

  it('un apodo inválido se rechaza antes de escribir', async () => {
    const eva = await player('eva');
    await expect(
      eva.repos.profiles.save(eva.uid, { nickname: 'E', avatarId: 'sol' }),
    ).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });
});
