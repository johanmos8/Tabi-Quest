import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { signInAnonymously } from 'firebase/auth';
import { disableNetwork, enableNetwork, terminate } from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import type {
  Group,
  Member,
  Proposal,
  Repositories,
  SubscribeCallbacks,
} from '../../src/data/index';
import { DataError } from '../../src/data/subscription';

/**
 * T-014 y T-019 de punta a punta: los repositorios reales escriben contra las REGLAS REALES
 * (firestore.rules) con usuarios anónimos del emulador de Auth. Si el adaptador escribiera algo que las
 * reglas rechazan, falla aquí. Corre con `pnpm test:emulator`.
 */
const PROJECT_ID = 'demo-tabi-quest-repo';
const host = process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] ?? '127.0.0.1';

let env: RulesTestEnvironment;
const clients: FirebaseServices[] = [];

interface Player {
  uid: string;
  repos: Repositories;
  services: FirebaseServices;
}

async function player(name: string): Promise<Player> {
  const services = initFirebase(
    readFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: PROJECT_ID, VITE_FIREBASE_EMULATOR_HOST: host }),
    { persistence: false, appName: name },
  );
  clients.push(services);
  const { user } = await signInAnonymously(services.auth);
  return { uid: user.uid, repos: createFirebaseRepositories(services), services };
}

/** Espera a que una suscripción emita un valor que cumpla `predicate` (o falle). */
function waitFor<T>(
  subscribe: (cb: SubscribeCallbacks<T>) => () => void,
  predicate: (value: T) => boolean,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = subscribe({
      next: (value) => {
        if (predicate(value)) {
          stop();
          resolve(value);
        }
      },
      error: (error) => {
        stop();
        reject(error);
      },
    });
  });
}

let ana: Player;
let beto: Player;
let groupId: string;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.clearFirestore();
  ana = await player('ana');
  beto = await player('beto');
});

afterAll(async () => {
  for (const c of clients) await terminate(c.db);
  await env?.cleanup();
});

describe('GroupRepository (T-014)', () => {
  it('crea el grupo con el viaje por defecto y a la creadora como organizadora', async () => {
    const result = await ana.repos.groups.create({
      name: '  Japón 2027 ',
      creatorUid: ana.uid,
      nickname: 'Ana',
      avatarId: 'zorro-1',
    });
    groupId = result.value.groupId;
    expect(result.value.inviteCode).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    await result.committed;

    const group = await waitFor<Group | null>(
      (cb) => ana.repos.groups.subscribe(groupId, cb),
      (g) => g !== null && g.createdAt !== null,
    );
    expect(group).toMatchObject({
      id: groupId,
      name: 'Japón 2027',
      memberCount: 1,
      ownerIds: [ana.uid],
      trip: { durationDays: 15, currency: 'JPY', startDate: null },
    });
    expect(group?.trip.cityIds).toHaveLength(6);

    const members = await waitFor<Member[]>(
      (cb) => ana.repos.groups.subscribeMembers(groupId, cb),
      (m) => m.length === 1,
    );
    expect(members[0]).toMatchObject({ uid: ana.uid, role: 'owner', nickname: 'Ana' });
  });

  it('alguien de fuera recibe "permission-denied"', async () => {
    const error = await waitFor<Group | null>(
      (cb) => beto.repos.groups.subscribe(groupId, cb),
      () => false,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataError);
    expect((error as DataError).code).toBe('permission-denied');
  });

  it('un nombre inválido se rechaza antes de escribir', async () => {
    await expect(
      ana.repos.groups.create({ name: ' ', creatorUid: ana.uid, nickname: 'Ana', avatarId: 'a' }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });
});

describe('ProposalRepository (T-019)', () => {
  beforeAll(async () => {
    // Beto entra al grupo saltándose las reglas: "unirse con código" llega en T-015.
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`groups/${groupId}/members/${beto.uid}`).set({
        role: 'member',
        nickname: 'Beto',
        avatarId: 'zorro-2',
        status: 'active',
        joinedAt: new Date(),
      });
    });
  });

  it('un miembro crea, edita y borra (lógico) su propuesta; el grupo la ve en tiempo real', async () => {
    const created = await beto.repos.proposals.create(groupId, beto.uid, {
      title: ' Fushimi Inari al amanecer ',
      category: 'temple',
    });
    await created.committed;
    const id = created.value.id;

    const seen = await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (list) => list.some((p) => p.id === id),
    );
    expect(seen.find((p) => p.id === id)).toMatchObject({
      authorId: beto.uid,
      title: 'Fushimi Inari al amanecer',
      cityId: 'tbd',
      votes: { [beto.uid]: 1 },
      settledStatus: null,
      deletedAt: null,
    });

    const edited = await beto.repos.proposals.update(groupId, id, {
      title: 'Fushimi Inari',
      category: 'temple',
      cityId: 'kyoto',
      costJpy: 0,
    });
    await edited.committed;
    await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (list) => list.some((p) => p.id === id && p.cityId === 'kyoto'),
    );

    const removed = await beto.repos.proposals.softDelete(groupId, id);
    await removed.committed;
    await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (list) => !list.some((p) => p.id === id),
    );
  });

  it('las reglas rechazan crear a nombre de otro, y el error llega como DataError', async () => {
    const forged = await beto.repos.proposals.create(groupId, ana.uid, {
      title: 'A nombre de Ana',
      category: 'food',
    });
    await expect(forged.committed).rejects.toMatchObject({
      name: 'DataError',
      code: 'permission-denied',
    });
  });

  it('un borrador inválido se rechaza antes de escribir', async () => {
    await expect(
      beto.repos.proposals.create(groupId, beto.uid, { title: '', category: 'karaoke' }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });

  it('sin red: la propuesta aparece al instante desde la caché y se confirma al reconectar', async () => {
    await disableNetwork(ana.services.db);
    const created = await ana.repos.proposals.create(groupId, ana.uid, {
      title: 'Ramen en Ichiran',
      category: 'food',
      cityId: 'osaka',
      costJpy: 1_500,
    });
    const id = created.value.id;
    const local = await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (list) => list.some((p) => p.id === id),
    );
    expect(local.find((p) => p.id === id)?.createdAt).not.toBeNull(); // hora estimada local

    await enableNetwork(ana.services.db);
    await created.committed;
    await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (list) => list.some((p) => p.id === id),
    );
  });
});
