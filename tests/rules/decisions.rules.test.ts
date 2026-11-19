import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-029 · PLAN-08.1, 08.3, design §5.2. Grupo: ana (organizadora), beto y eva (miembros), carlos
 * (invitado); dani no es del grupo. Cada caso negativo cambia UNA sola cosa respecto del válido.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-decisions');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', beto: 'member', eva: 'member', carlos: 'guest' });
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();
const PATH = 'groups/g1/decisions/d1';
const inDays = (days: number) =>
  firebase.firestore.Timestamp.fromMillis(Date.now() + days * 24 * 60 * 60 * 1000);

/** Lo que escribe DecisionRepository.create. */
function newDecision(authorId: string, overrides: Record<string, unknown> = {}) {
  return {
    authorId,
    question: '¿Qué ciudades visitamos?',
    description: null,
    options: { o1: 'Tokio', o2: 'Kioto', o3: 'Osaka' },
    multi: false,
    kind: 'cities',
    closesAt: inDays(7),
    votes: {},
    closedAt: null,
    resultOptionId: null,
    createdAt: serverTime(),
    updatedAt: serverTime(),
    ...overrides,
  };
}

async function seedDecision(overrides: Record<string, unknown> = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx
      .firestore()
      .doc(PATH)
      .set({ ...newDecision('beto'), createdAt: new Date(), updatedAt: new Date(), ...overrides });
  });
}

describe('crear decisiones (PLAN-08.1)', () => {
  it('un miembro crea una decisión', async () => {
    await assertSucceeds(db('beto').doc(PATH).set(newDecision('beto')));
  });

  it.each([
    ['a nombre de otro', { authorId: 'ana' }],
    ['con una sola opción', { options: { o1: 'Tokio' } }],
    [
      'con 11 opciones',
      {
        options: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`o${i + 1}`, `Op ${i}`])),
      },
    ],
    ['con ids de opción inventados', { options: { o1: 'Tokio', x: 'Kioto' } }],
    ['con fecha de cierre en el pasado', { closesAt: inDays(-1) }],
    ['con votos ya cargados', { votes: { beto: ['o1'] } }],
    ['ya cerrada', { closedAt: serverTime() }],
    ['con resultado ya fijado', { resultOptionId: 'o1' }],
    ['con tipo inventado', { kind: 'karaoke' }],
    ['con pregunta vacía', { question: '' }],
    ['con multi que no es booleano', { multi: 'sí' }],
    ['con campos extra', { status: 'closed' }],
  ])('falla %s', async (_name, overrides) => {
    const data = newDecision('beto', overrides);
    await assertFails(db('beto').doc(PATH).set(data));
  });

  it('un invitado y alguien de fuera no crean; tampoco leen los de fuera', async () => {
    await assertFails(db('carlos').doc(PATH).set(newDecision('carlos')));
    await assertFails(db('dani').doc(PATH).set(newDecision('dani')));
    await seedDecision();
    await assertSucceeds(db('carlos').doc(PATH).get());
    await assertFails(db('dani').doc(PATH).get());
  });
});

describe('votar decisiones (PLAN-08.3, design §5.2)', () => {
  it('voto simple: una opción existente; se puede cambiar', async () => {
    await seedDecision();
    await assertSucceeds(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o2'] }),
    );
    await assertSucceeds(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o3'] }),
    );
  });

  it('voto múltiple: varias opciones', async () => {
    await seedDecision({ multi: true });
    await assertSucceeds(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o1', 'o3'] }),
    );
  });

  it('voto ajeno rechazado, aunque ya haya votado', async () => {
    await seedDecision();
    await assertSucceeds(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o1'] }),
    );
    await assertFails(
      db('eva')
        .doc(PATH)
        .update({ 'votes.beto': ['o2'] }),
    );
  });

  it('voto tardío rechazado (hora del servidor)', async () => {
    await seedDecision({ closesAt: inDays(-1) });
    await assertFails(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o1'] }),
    );
  });

  it('voto en una decisión cerrada antes de tiempo rechazado', async () => {
    await seedDecision({ closedAt: new Date() });
    await assertFails(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o1'] }),
    );
  });

  it.each([
    ['dos opciones en un voto simple', ['o1', 'o2']],
    ['una opción que no existe', ['o9']],
    ['la misma opción dos veces', ['o1', 'o1']],
    ['un voto vacío', []],
  ])('falla con %s', async (_name, vote) => {
    await seedDecision({ multi: _name === 'la misma opción dos veces' });
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': vote }));
  });

  it('un voto que no es lista falla', async () => {
    await seedDecision();
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': 'o1' }));
  });

  it('un voto no puede colar otros cambios; ni cerrar ni fijar resultado (T-031)', async () => {
    await seedDecision();
    await assertFails(
      db('eva')
        .doc(PATH)
        .update({ 'votes.eva': ['o1'], question: 'Otra' }),
    );
    await assertFails(db('ana').doc(PATH).update({ closedAt: serverTime() }));
    await assertFails(db('ana').doc(PATH).update({ resultOptionId: 'o1' }));
  });

  it('un invitado no vota; nadie borra', async () => {
    await seedDecision();
    await assertFails(
      db('carlos')
        .doc(PATH)
        .update({ 'votes.carlos': ['o1'] }),
    );
    await assertFails(db('ana').doc(PATH).delete());
  });
});
