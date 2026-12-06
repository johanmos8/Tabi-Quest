import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { signInAnonymously } from 'firebase/auth';
import { disableNetwork, enableNetwork, terminate } from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import seedContent from '../../src/content/seed-itinerary.json';
import { deriveDecisionResult } from '../../src/domain/decisions';
import type {
  Decision,
  FeedEvent,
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
let inviteCode: string;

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
    inviteCode = result.value.inviteCode;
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

describe('GroupRepository.join (T-015)', () => {
  it('con el código entra como miembro y suma 1 a memberCount, contra las reglas reales', async () => {
    // En minúsculas y con espacios: el código se normaliza antes de consultarlo.
    const joined = await beto.repos.groups.join(` ${inviteCode.toLowerCase()} `, {
      uid: beto.uid,
      nickname: 'Beto',
      avatarId: 'zorro-2',
    });
    expect(joined.value).toEqual({ groupId, alreadyMember: false });
    await joined.committed;

    const group = await waitFor<Group | null>(
      (cb) => beto.repos.groups.subscribe(groupId, cb),
      (g) => g?.memberCount === 2,
    );
    expect(group?.memberCount).toBe(2);
    const members = await waitFor<Member[]>(
      (cb) => beto.repos.groups.subscribeMembers(groupId, cb),
      (m) => m.length === 2,
    );
    expect(members.find((m) => m.uid === beto.uid)?.role).toBe('member');
  });

  it('abrir el link otra vez no falla ni vuelve a sumar', async () => {
    const again = await beto.repos.groups.join(inviteCode, {
      uid: beto.uid,
      nickname: 'Beto',
      avatarId: 'zorro-2',
    });
    expect(again.value).toEqual({ groupId, alreadyMember: true });
    await again.committed;
  });

  it.each([
    ['un código que no existe', 'AAAAA2'],
    ['un código mal formado', 'K7M'],
    ['un código con caracteres ambiguos', 'K7MPQO'],
  ])('con %s responde "Código inválido o vencido"', async (_name, code) => {
    await expect(
      beto.repos.groups.join(code, { uid: beto.uid, nickname: 'Beto', avatarId: 'z' }),
    ).rejects.toMatchObject({ code: 'not-found', message: 'Código inválido o vencido.' });
  });

  it('un apodo inválido se rechaza antes de escribir', async () => {
    await expect(
      beto.repos.groups.join(inviteCode, { uid: beto.uid, nickname: 'B', avatarId: 'z' }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });
});

describe('ProposalRepository (T-019)', () => {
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

describe('ProposalRepository.vote (T-022)', () => {
  it('dos votos sin red de personas distintas se combinan al reconectar (design §5.2)', async () => {
    const created = await ana.repos.proposals.create(groupId, ana.uid, {
      title: 'Kiyomizu-dera',
      category: 'temple',
      cityId: 'kyoto',
    });
    await created.committed;
    const id = created.value.id;

    // Los dos pierden la red y votan la misma propuesta "a la vez".
    await disableNetwork(ana.services.db);
    await disableNetwork(beto.services.db);
    const anaVote = await ana.repos.proposals.vote(groupId, id, ana.uid, 0);
    const betoVote = await beto.repos.proposals.vote(groupId, id, beto.uid, -1);
    await enableNetwork(beto.services.db);
    await enableNetwork(ana.services.db);
    await Promise.all([anaVote.committed, betoVote.committed]);

    const list = await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (all) => {
        const p = all.find((x) => x.id === id);
        return p?.votes[beto.uid] === -1 && p.votes[ana.uid] === 0;
      },
    );
    expect(list.find((p) => p.id === id)?.votes).toEqual({ [ana.uid]: 0, [beto.uid]: -1 });
  });

  it('cambiar el voto lo reemplaza, nunca acumula (PLAN-03.2)', async () => {
    const created = await beto.repos.proposals.create(groupId, beto.uid, {
      title: 'Nara: ciervos y Todai-ji',
      category: 'nature',
    });
    await created.committed;
    const id = created.value.id;
    await (
      await ana.repos.proposals.vote(groupId, id, ana.uid, 1)
    ).committed;
    await (
      await ana.repos.proposals.vote(groupId, id, ana.uid, -1)
    ).committed;

    const list = await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (all) => all.find((x) => x.id === id)?.votes[ana.uid] === -1,
    );
    expect(list.find((p) => p.id === id)?.votes).toEqual({ [beto.uid]: 1, [ana.uid]: -1 });
  });

  it('votar con la clave de otro lo rechazan las reglas', async () => {
    const created = await ana.repos.proposals.create(groupId, ana.uid, {
      title: 'Dotonbori de noche',
      category: 'nightlife',
    });
    await created.committed;
    const forged = await beto.repos.proposals.vote(groupId, created.value.id, ana.uid, -1);
    await expect(forged.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('un valor de voto inválido se rechaza antes de escribir', async () => {
    await expect(
      ana.repos.proposals.vote(groupId, 'x', ana.uid, 2 as unknown as 1),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });
});

describe('DecisionRepository (T-029)', () => {
  it('un miembro crea una decisión y el grupo vota en tiempo real', async () => {
    const created = await beto.repos.decisions.create(groupId, beto.uid, {
      question: '¿Qué ciudades visitamos?',
      options: ['Tokio', 'Kioto', 'Osaka'],
      multi: true,
      closesAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      kind: 'cities',
    });
    await created.committed;
    const id = created.value.id;

    await (
      await ana.repos.decisions.vote(groupId, id, ana.uid, ['o1', 'o2'])
    ).committed;
    await (
      await beto.repos.decisions.vote(groupId, id, beto.uid, ['o2'])
    ).committed;

    const list = await waitFor<Decision[]>(
      (cb) => ana.repos.decisions.subscribe(groupId, cb),
      (all) => Object.keys(all.find((d) => d.id === id)?.votes ?? {}).length === 2,
    );
    const decision = list.find((d) => d.id === id)!;
    expect(decision).toMatchObject({
      question: '¿Qué ciudades visitamos?',
      options: { o1: 'Tokio', o2: 'Kioto', o3: 'Osaka' },
      multi: true,
      kind: 'cities',
      closedAt: null,
    });
    const result = deriveDecisionResult(decision, [ana.uid, beto.uid], Date.now());
    expect(result).toMatchObject({ status: 'open', leaders: ['o2'], canCloseEarly: true });
  });

  it('un voto hecho sin red antes del cierre, que llega después, se rechaza (hora del servidor)', async () => {
    const created = await ana.repos.decisions.create(groupId, ana.uid, {
      question: '¿eSIM o Pocket WiFi?',
      options: ['eSIM', 'Pocket WiFi'],
      multi: false,
      closesAt: Date.now() + 2_500,
      kind: 'connectivity',
    });
    await created.committed;

    await disableNetwork(beto.services.db);
    const late = await beto.repos.decisions.vote(groupId, created.value.id, beto.uid, ['o1']);
    await new Promise((resolve) => setTimeout(resolve, 3_500)); // pasa la fecha de cierre sin red
    await enableNetwork(beto.services.db);
    await expect(late.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('un borrador inválido o un voto vacío se rechazan antes de escribir', async () => {
    await expect(
      ana.repos.decisions.create(groupId, ana.uid, {
        question: '¿Algo?',
        options: ['Solo una'],
        multi: false,
        closesAt: Date.now() + 60_000,
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(ana.repos.decisions.vote(groupId, 'x', ana.uid, [])).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });
});

describe('cierre y desempate de decisiones (T-031)', () => {
  it('empate: la organizadora cierra antes de tiempo y elige el resultado; un miembro no puede', async () => {
    const created = await ana.repos.decisions.create(groupId, ana.uid, {
      question: '¿JR Pass o pases regionales?',
      options: ['JR Pass', 'Pases regionales'],
      multi: false,
      closesAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      kind: 'rail-pass',
    });
    await created.committed;
    const id = created.value.id;
    await (
      await ana.repos.decisions.vote(groupId, id, ana.uid, ['o1'])
    ).committed;
    await (
      await beto.repos.decisions.vote(groupId, id, beto.uid, ['o2'])
    ).committed;

    // Beto no es organizador.
    const forged = await beto.repos.decisions.closeEarly(groupId, id);
    await expect(forged.committed).rejects.toMatchObject({ code: 'permission-denied' });

    // Votaron los 2 miembros: Ana cierra antes de tiempo y queda en empate.
    await (
      await ana.repos.decisions.closeEarly(groupId, id)
    ).committed;
    const members = [ana.uid, beto.uid];
    // Esperar el cierre Y los dos votos: la vista local de Ana puede mostrar su propio cierre antes de
    // recibir el voto de Beto (el servidor ya tenía ambos al aceptar el cierre).
    const closed = await waitFor<Decision[]>(
      (cb) => ana.repos.decisions.subscribe(groupId, cb),
      (all) => {
        const d = all.find((x) => x.id === id);
        return d?.closedAt != null && Object.keys(d.votes).length === 2;
      },
    );
    expect(
      deriveDecisionResult(
        closed.find((d) => d.id === id)!,
        members,
        Date.now(),
      ),
    ).toMatchObject({
      status: 'tie',
      leaders: ['o1', 'o2'],
    });

    // Ana rompe el empate.
    await (
      await ana.repos.decisions.resolveTie(groupId, id, 'o2')
    ).committed;
    const resolved = await waitFor<Decision[]>(
      (cb) => beto.repos.decisions.subscribe(groupId, cb),
      (all) => all.find((d) => d.id === id)?.resultOptionId === 'o2',
    );
    expect(
      deriveDecisionResult(
        resolved.find((d) => d.id === id)!,
        members,
        Date.now(),
      ),
    ).toMatchObject({ status: 'closed', resultOptionId: 'o2' });

    // Ya no se vota.
    const late = await beto.repos.decisions.vote(groupId, id, beto.uid, ['o1']);
    await expect(late.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('una opción con formato inválido se rechaza antes de escribir', async () => {
    await expect(ana.repos.decisions.resolveTie(groupId, 'x', 'o11')).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });
});

describe('feed: asentar, override y cierre (T-025)', () => {
  it('dos clientes que aprueban a la vez producen un solo evento, y ninguno ve error', async () => {
    const created = await ana.repos.proposals.create(groupId, ana.uid, {
      title: 'teamLab Planets',
      category: 'experience',
      cityId: 'tokyo',
    });
    await created.committed;
    const id = created.value.id;

    // Los dos detectan la aprobación y la asientan "a la vez".
    const [a, b] = await Promise.all([
      ana.repos.proposals.settle(groupId, id, 'approved'),
      beto.repos.proposals.settle(groupId, id, 'approved'),
    ]);
    await Promise.all([a.committed, b.committed]);

    const feed = await waitFor<FeedEvent[]>(
      (cb) => beto.repos.feed.subscribe(groupId, cb),
      (events) => events.some((e) => e.refId === id),
    );
    expect(feed.filter((e) => e.refId === id)).toEqual([
      expect.objectContaining({ id: `approved_${id}`, type: 'proposal-approved', actorId: null }),
    ]);
    const list = await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (all) => all.find((p) => p.id === id)?.settledStatus === 'approved',
    );
    expect(list.find((p) => p.id === id)?.settledStatus).toBe('approved');
  });

  it('asentar el resultado contrario después sí falla (no se cambia lo ya asentado)', async () => {
    const created = await beto.repos.proposals.create(groupId, beto.uid, {
      title: 'Ichiran',
      category: 'food',
    });
    await created.committed;
    await (
      await ana.repos.proposals.settle(groupId, created.value.id, 'approved')
    ).committed;
    const contrary = await beto.repos.proposals.settle(groupId, created.value.id, 'discarded');
    await expect(contrary.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('el override de la organizadora queda registrado en la propuesta y en el feed', async () => {
    const created = await beto.repos.proposals.create(groupId, beto.uid, {
      title: 'Universal Studios',
      category: 'experience',
      cityId: 'osaka',
    });
    await created.committed;
    const id = created.value.id;
    await (
      await ana.repos.proposals.setManualStatus(groupId, id, ana.uid, 'approved')
    ).committed;

    const list = await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (all) => all.find((p) => p.id === id)?.manualStatus === 'approved',
    );
    expect(list.find((p) => p.id === id)).toMatchObject({ manualBy: ana.uid });
    expect(list.find((p) => p.id === id)?.manualAt).not.toBeNull();
    const feed = await waitFor<FeedEvent[]>(
      (cb) => beto.repos.feed.subscribe(groupId, cb),
      (events) => events.some((e) => e.refId === id && e.type === 'proposal-manual'),
    );
    expect(feed.find((e) => e.refId === id)).toMatchObject({
      actorId: ana.uid,
      data: { manualStatus: 'approved' },
    });

    // Un miembro que no es organizador no puede.
    const forged = await beto.repos.proposals.setManualStatus(groupId, id, beto.uid, 'discarded');
    await expect(forged.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('el cierre de una decisión se registra una sola vez aunque lo intenten dos', async () => {
    const created = await ana.repos.decisions.create(groupId, ana.uid, {
      question: '¿Hotel fijo o moverse?',
      options: ['Fijo', 'Moverse'],
      multi: false,
      closesAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      kind: 'lodging',
    });
    await created.committed;
    const id = created.value.id;
    await (
      await ana.repos.decisions.vote(groupId, id, ana.uid, ['o1'])
    ).committed;
    await (
      await beto.repos.decisions.vote(groupId, id, beto.uid, ['o1'])
    ).committed;

    // Abierta: el registro del cierre se rechaza.
    const early = await beto.repos.decisions.recordClosed(groupId, id, {
      status: 'closed',
      resultOptionId: 'o1',
    });
    await expect(early.committed).rejects.toMatchObject({ code: 'permission-denied' });

    await (
      await ana.repos.decisions.closeEarly(groupId, id)
    ).committed;
    const result = { status: 'closed' as const, resultOptionId: 'o1' };
    const [a, b] = await Promise.all([
      ana.repos.decisions.recordClosed(groupId, id, result),
      beto.repos.decisions.recordClosed(groupId, id, result),
    ]);
    await Promise.all([a.committed, b.committed]);

    const feed = await waitFor<FeedEvent[]>(
      (cb) => ana.repos.feed.subscribe(groupId, cb),
      (events) => events.some((e) => e.refId === id),
    );
    expect(feed.filter((e) => e.refId === id)).toEqual([
      expect.objectContaining({
        id: `closed_${id}`,
        data: { status: 'closed', resultOptionId: 'o1' },
      }),
    ]);
  });
});

describe('itinerario de ejemplo (T-026)', () => {
  const seedOnly = (list: Proposal[]) => list.filter((p) => p.source === 'seed');
  const total = seedContent.items.length;

  it('la organizadora carga el ejemplo: propuestas abiertas, sin votos, con día sugerido', async () => {
    const loaded = await ana.repos.proposals.loadSeed(groupId, ana.uid, seedContent.items);
    expect(loaded.value).toEqual({ created: total, restored: 0 });
    await loaded.committed;

    const list = await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (all) => seedOnly(all).length === total,
    );
    const sensoji = list.find((p) => p.id === 'seed-d02-sensoji');
    expect(sensoji).toMatchObject({
      source: 'seed',
      suggestedDay: 2,
      cityId: 'tokyo',
      category: 'temple',
      votes: {},
      settledStatus: null,
    });
  });

  it('cargar dos veces no duplica (criterio de T-026)', async () => {
    const again = await ana.repos.proposals.loadSeed(groupId, ana.uid, seedContent.items);
    expect(again.value).toEqual({ created: 0, restored: 0 });
    await again.committed;
    const list = await waitFor<Proposal[]>(
      (cb) => ana.repos.proposals.subscribe(groupId, cb),
      (all) => seedOnly(all).length === total,
    );
    expect(new Set(seedOnly(list).map((p) => p.id)).size).toBe(total);
  });

  it('un miembro que no es organizador no puede cargarlo', async () => {
    const attempt = await beto.repos.proposals.loadSeed(
      groupId,
      beto.uid,
      seedContent.items.slice(0, 1).map((i) => ({ ...i, id: 'd01-intento-beto' })),
    );
    await expect(attempt.committed).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('quitar el ejemplo lo oculta todo; volver a cargar lo restaura sin duplicar', async () => {
    const removed = await ana.repos.proposals.removeSeed(groupId);
    expect(removed.value.removed).toBe(total);
    await removed.committed;
    await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (all) => seedOnly(all).length === 0,
    );

    const restored = await ana.repos.proposals.loadSeed(groupId, ana.uid, seedContent.items);
    expect(restored.value).toEqual({ created: 0, restored: total });
    await restored.committed;
    await waitFor<Proposal[]>(
      (cb) => beto.repos.proposals.subscribe(groupId, cb),
      (all) => seedOnly(all).length === total,
    );
  });

  it('dos cargas a la vez: una gana, la otra se da por buena y no hay duplicados', async () => {
    // Borrado real (con permisos de administrador) para que las dos cargas intenten CREAR: si solo
    // estuvieran eliminadas, ambas restaurarían sin chocar y el test no probaría el choque.
    await env.withSecurityRulesDisabled(async (ctx) => {
      const store = ctx.firestore();
      const batch = store.batch();
      for (const item of seedContent.items) {
        batch.delete(store.doc(`groups/${groupId}/proposals/seed-${item.id}`));
      }
      await batch.commit();
    });
    // Dos organizadores en clientes distintos: desde un mismo cliente, la segunda carga leería de la
    // caché las escrituras pendientes de la primera y no chocaría nunca.
    const setRole = (role: string) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().doc(`groups/${groupId}/members/${beto.uid}`).update({ role });
      });
    await setRole('owner');
    try {
      const [a, b] = await Promise.all([
        ana.repos.proposals.loadSeed(groupId, ana.uid, seedContent.items),
        beto.repos.proposals.loadSeed(groupId, beto.uid, seedContent.items),
      ]);
      // Los dos planificaron crear todo: el choque es real.
      expect(a.value.created).toBe(total);
      expect(b.value.created).toBe(total);
      await Promise.all([a.committed, b.committed]);
      const list = await waitFor<Proposal[]>(
        (cb) => beto.repos.proposals.subscribe(groupId, cb),
        (all) => seedOnly(all).length === total,
      );
      expect(seedOnly(list)).toHaveLength(total);
      expect(new Set(seedOnly(list).map((p) => p.id)).size).toBe(total);
    } finally {
      await setRole('member');
    }
  });
});
