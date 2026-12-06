import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { clientTime, rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-025 · PLAN-04.2, 04.5, 08.3. El feed solo se crea, y cada evento tiene que ser coherente con el
 * documento al que se refiere. Grupo: ana (organizadora), beto y eva (miembros), carlos (invitado).
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-feed');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', beto: 'member', eva: 'member', carlos: 'guest' });
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();
const daysFromNow = (d: number) =>
  firebase.firestore.Timestamp.fromMillis(Date.now() + d * 24 * 60 * 60 * 1000);

async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc(path).set(data);
  });
}

function event(overrides: Record<string, unknown> = {}) {
  return {
    type: 'decision-closed',
    refId: 'd1',
    actorId: null,
    at: serverTime(),
    data: { status: 'closed', resultOptionId: 'o1' },
    ...overrides,
  };
}

describe('leer y modificar el feed', () => {
  beforeEach(() => seed('groups/g1/feed/closed_d1', { ...event(), at: new Date() }));

  it('miembros e invitados leen; alguien de fuera no', async () => {
    await assertSucceeds(db('carlos').collection('groups/g1/feed').get());
    await assertFails(db('dani').collection('groups/g1/feed').get());
  });

  it('nadie edita ni borra un evento', async () => {
    await assertFails(db('ana').doc('groups/g1/feed/closed_d1').update({ actorId: 'ana' }));
    await assertFails(db('ana').doc('groups/g1/feed/closed_d1').delete());
  });
});

describe('evento de decisión cerrada (feed/closed_{did})', () => {
  const decision = (overrides: Record<string, unknown>) => ({
    authorId: 'beto',
    question: '¿Fechas?',
    options: { o1: 'A', o2: 'B' },
    multi: false,
    kind: 'dates',
    votes: { ana: ['o1'] },
    closesAt: daysFromNow(-1),
    closedAt: null,
    resultOptionId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  it('cualquier miembro lo registra si la decisión ya cerró por fecha', async () => {
    await seed('groups/g1/decisions/d1', decision({}));
    await assertSucceeds(db('eva').doc('groups/g1/feed/closed_d1').set(event()));
  });

  it('también si se cerró antes de tiempo', async () => {
    await seed(
      'groups/g1/decisions/d1',
      decision({ closesAt: daysFromNow(3), closedAt: new Date() }),
    );
    await assertSucceeds(db('eva').doc('groups/g1/feed/closed_d1').set(event()));
  });

  it('no si la decisión sigue abierta', async () => {
    await seed('groups/g1/decisions/d1', decision({ closesAt: daysFromNow(3) }));
    await assertFails(db('eva').doc('groups/g1/feed/closed_d1').set(event()));
  });

  it('un segundo registro del mismo cierre choca (un solo evento)', async () => {
    await seed('groups/g1/decisions/d1', decision({}));
    await assertSucceeds(db('eva').doc('groups/g1/feed/closed_d1').set(event()));
    await assertFails(db('beto').doc('groups/g1/feed/closed_d1').set(event()));
  });

  it.each([
    ['con id que no corresponde', 'closed_otra', {}],
    ['con actor (es automático)', 'closed_d1', { actorId: 'eva' }],
    ['con estado inventado', 'closed_d1', { data: { status: 'quizás', resultOptionId: null } }],
    ['con datos extra', 'closed_d1', { data: { status: 'closed', resultOptionId: 'o1', x: 'y' } }],
    ['con fecha del cliente', 'closed_d1', { at: clientTime() }],
    ['con campos extra', 'closed_d1', { extra: true }],
  ])('falla %s', async (_name, eventId, overrides) => {
    await seed('groups/g1/decisions/d1', decision({}));
    await assertFails(db('eva').doc(`groups/g1/feed/${eventId}`).set(event(overrides)));
  });

  it('un invitado no registra eventos', async () => {
    await seed('groups/g1/decisions/d1', decision({}));
    await assertFails(db('carlos').doc('groups/g1/feed/closed_d1').set(event()));
  });
});

describe('eventos de propuestas', () => {
  const proposal = {
    authorId: 'beto',
    title: 'Fushimi Inari',
    category: 'temple',
    cityId: 'kyoto',
    costJpy: 0,
    link: null,
    note: null,
    votes: { beto: 1 },
    manualStatus: null,
    settledStatus: null,
    source: 'user',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };
  beforeEach(() => seed('groups/g1/proposals/p1', proposal));

  it('un evento de aprobación sin asentar la propuesta en el mismo batch falla', async () => {
    await assertFails(
      db('eva')
        .doc('groups/g1/feed/approved_p1')
        .set(event({ type: 'proposal-approved', refId: 'p1', data: {} })),
    );
  });

  it('el override manual: evento del organizador junto con el cambio registrado', async () => {
    const ana = db('ana');
    const batch = ana.batch();
    batch.update(ana.doc('groups/g1/proposals/p1'), {
      manualStatus: 'approved',
      manualBy: 'ana',
      manualAt: serverTime(),
      updatedAt: serverTime(),
    });
    batch.set(
      ana.doc('groups/g1/feed/manual_p1_abc123'),
      event({
        type: 'proposal-manual',
        refId: 'p1',
        actorId: 'ana',
        data: { manualStatus: 'approved' },
      }),
    );
    await assertSucceeds(batch.commit());
  });

  it('un evento manual sin el cambio en la propuesta, o de alguien que no es organizador, falla', async () => {
    const manual = event({
      type: 'proposal-manual',
      refId: 'p1',
      actorId: 'ana',
      data: { manualStatus: 'approved' },
    });
    await assertFails(db('ana').doc('groups/g1/feed/manual_p1_abc123').set(manual));
    await assertFails(
      db('beto')
        .doc('groups/g1/feed/manual_p1_abc123')
        .set({ ...manual, actorId: 'beto' }),
    );
  });
});
