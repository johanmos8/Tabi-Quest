import { deleteApp } from 'firebase/app';
import { signInAnonymously } from 'firebase/auth';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { afterAll, describe, expect, it } from 'vitest';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import type { Group, Profile, Repositories, SubscribeCallbacks } from '../../src/data/index';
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
    ).toEqual({ nickname: 'Ana', avatarId: 'sakura', activeGroupId: null });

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
    ).toEqual({ nickname: 'Beto', avatarId: 'yama', activeGroupId: null });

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

describe('crear el grupo y recordarlo (T-014)', () => {
  it('crea el grupo con el perfil como organizador y lo deja como grupo activo', async () => {
    const fer = await player('fer');
    await (
      await fer.repos.profiles.save(fer.uid, { nickname: 'Fer', avatarId: 'kikko' })
    ).committed;

    const created = await fer.repos.groups.create({
      name: 'Japón 2027',
      creatorUid: fer.uid,
      nickname: 'Fer',
      avatarId: 'kikko',
    });
    await created.committed;
    await (
      await fer.repos.profiles.setActiveGroup(fer.uid, created.value.groupId)
    ).committed;

    const profile = await waitFor<Profile | null>(
      (cb) => fer.repos.profiles.subscribe(fer.uid, cb),
      (p) => p?.activeGroupId === created.value.groupId,
    );
    expect(profile).toEqual({
      nickname: 'Fer',
      avatarId: 'kikko',
      activeGroupId: created.value.groupId,
    });
  });

  it('sin red: grupo y grupo activo quedan en la caché y suben en orden al reconectar', async () => {
    const gabi = await player('gabi');
    await (
      await gabi.repos.profiles.save(gabi.uid, { nickname: 'Gabi', avatarId: 'shippo' })
    ).committed;
    await disableNetwork(gabi.services.db);

    const created = await gabi.repos.groups.create({
      name: 'Sin red',
      creatorUid: gabi.uid,
      nickname: 'Gabi',
      avatarId: 'shippo',
    });
    const active = await gabi.repos.profiles.setActiveGroup(gabi.uid, created.value.groupId);
    expect(
      await waitFor<Profile | null>(
        (cb) => gabi.repos.profiles.subscribe(gabi.uid, cb),
        (p) => p?.activeGroupId === created.value.groupId,
      ),
    ).not.toBeNull();

    await enableNetwork(gabi.services.db);
    await expect(created.committed).resolves.toBeUndefined();
    await expect(active.committed).resolves.toBeUndefined();
  });

  it('no deja apuntar a un grupo del que no es miembro', async () => {
    const hugo = await player('hugo');
    const ines = await player('ines');
    await (
      await hugo.repos.profiles.save(hugo.uid, { nickname: 'Hugo', avatarId: 'sol' })
    ).committed;
    await (
      await ines.repos.profiles.save(ines.uid, { nickname: 'Inés', avatarId: 'luna' })
    ).committed;
    const created = await ines.repos.groups.create({
      name: 'De Inés',
      creatorUid: ines.uid,
      nickname: 'Inés',
      avatarId: 'luna',
    });
    await created.committed;

    const attempt = await hugo.repos.profiles.setActiveGroup(hugo.uid, created.value.groupId);
    await expect(attempt.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });
});

describe('unirse y recordarlo (T-015)', () => {
  it('con el código entra al grupo y lo deja como grupo activo (las reglas ven al miembro nuevo)', async () => {
    const juan = await player('juan');
    const kim = await player('kim');
    await (
      await juan.repos.profiles.save(juan.uid, { nickname: 'Juan', avatarId: 'sol' })
    ).committed;
    await (
      await kim.repos.profiles.save(kim.uid, { nickname: 'Kim', avatarId: 'hoshi' })
    ).committed;
    const created = await juan.repos.groups.create({
      name: 'De Juan',
      creatorUid: juan.uid,
      nickname: 'Juan',
      avatarId: 'sol',
    });
    await created.committed;

    const joined = await kim.repos.groups.join(created.value.inviteCode.toLowerCase(), {
      uid: kim.uid,
      nickname: 'Kim',
      avatarId: 'hoshi',
    });
    await joined.committed;
    await (
      await kim.repos.profiles.setActiveGroup(kim.uid, joined.value.groupId)
    ).committed;

    expect(
      await waitFor<Profile | null>(
        (cb) => kim.repos.profiles.subscribe(kim.uid, cb),
        (p) => p?.activeGroupId === created.value.groupId,
      ),
    ).toMatchObject({ activeGroupId: created.value.groupId });
  });

  it('un código que no existe da "not-found" con el mensaje genérico', async () => {
    const leo = await player('leo');
    await expect(
      leo.repos.groups.join('ZZZZZZ', { uid: leo.uid, nickname: 'Leo', avatarId: 'sol' }),
    ).rejects.toMatchObject({ code: 'not-found', message: 'Código inválido o vencido.' });
  });

  it('sin red falla con "unavailable" (la pantalla pide conexión)', async () => {
    const mia = await player('mia');
    await disableNetwork(mia.services.db);
    await expect(
      mia.repos.groups.join('K7MPQ2', { uid: mia.uid, nickname: 'Mía', avatarId: 'sol' }),
    ).rejects.toMatchObject({ code: 'unavailable' });
    await enableNetwork(mia.services.db);
  });
});

describe('regenerar la invitación (T-016)', () => {
  it('el código viejo queda "inválido o vencido", el nuevo sirve y solo el organizador regenera', async () => {
    const nora = await player('nora');
    const omar = await player('omar');
    const paz = await player('paz');
    const created = await nora.repos.groups.create({
      name: 'De Nora',
      creatorUid: nora.uid,
      nickname: 'Nora',
      avatarId: 'sol',
    });
    await created.committed;
    const old = created.value.inviteCode;
    await (
      await omar.repos.groups.join(old, { uid: omar.uid, nickname: 'Omar', avatarId: 'luna' })
    ).committed;

    await expect(
      omar.repos.groups.regenerateInviteCode(created.value.groupId),
    ).rejects.toMatchObject({ code: 'permission-denied' });
    const { inviteCode } = await nora.repos.groups.regenerateInviteCode(created.value.groupId);
    expect(inviteCode).not.toBe(old);

    await expect(
      paz.repos.groups.join(old, { uid: paz.uid, nickname: 'Paz', avatarId: 'nami' }),
    ).rejects.toMatchObject({ code: 'not-found', message: 'Código inválido o vencido.' });
    await (
      await paz.repos.groups.join(inviteCode, { uid: paz.uid, nickname: 'Paz', avatarId: 'nami' })
    ).committed;

    // Omar, que entró con el código viejo, sigue viendo el grupo con el código nuevo.
    const group = await waitFor<Group | null>(
      (cb) => omar.repos.groups.subscribe(created.value.groupId, cb),
      (g) => g?.inviteCode === inviteCode,
    );
    expect(group?.memberCount).toBe(3);
  });
});
