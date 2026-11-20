import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { clientTime, rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-026 · ITIN-08.2, 08.4: propuestas del itinerario de ejemplo. Grupo: ana y olga (organizadoras),
 * beto (miembro). Cada caso negativo cambia UNA sola cosa respecto del válido.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-seed');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', olga: 'owner', beto: 'member' });
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();
const ID = 'seed-d02-sensoji';
const PATH = `groups/g1/proposals/${ID}`;

/** Lo que escribe ProposalRepository.loadSeed. */
function seedProposal(authorId: string, overrides: Record<string, unknown> = {}) {
  return {
    authorId,
    title: 'Senso-ji y la calle Nakamise',
    category: 'temple',
    cityId: 'tokyo',
    costJpy: 0,
    link: null,
    note: null,
    votes: {},
    manualStatus: null,
    settledStatus: null,
    source: 'seed',
    suggestedDay: 2,
    createdAt: serverTime(),
    updatedAt: serverTime(),
    deletedAt: null,
    ...overrides,
  };
}

describe('cargar el ejemplo (ITIN-08.2)', () => {
  it('una organizadora crea la propuesta del ejemplo: sin votos, con id fijo y día sugerido', async () => {
    await assertSucceeds(db('ana').doc(PATH).set(seedProposal('ana')));
  });

  it('un miembro que no es organizador, no', async () => {
    await assertFails(db('beto').doc(PATH).set(seedProposal('beto')));
  });

  it('con un id que no es seed-dNN-…, no', async () => {
    await assertFails(db('ana').doc('groups/g1/proposals/cualquiera').set(seedProposal('ana')));
  });

  it.each<[string, Record<string, unknown>]>([
    ['con votos (sesgaría la votación)', { votes: { ana: 1 } }],
    ['con día sugerido 0', { suggestedDay: 0 }],
    ['con día sugerido no entero', { suggestedDay: 2.5 }],
    ['con fecha del cliente', { createdAt: clientTime() }],
  ])('falla %s', async (_name, overrides) => {
    await assertFails(db('ana').doc(PATH).set(seedProposal('ana', overrides)));
  });

  it('falla sin día sugerido', async () => {
    const data: Record<string, unknown> = seedProposal('ana');
    delete data.suggestedDay;
    await assertFails(db('ana').doc(PATH).set(data));
  });

  it('una propuesta normal no puede llevar día sugerido', async () => {
    const normal: Record<string, unknown> = {
      ...seedProposal('beto'),
      source: 'user',
      votes: { beto: 1 },
    };
    await assertFails(db('beto').doc('groups/g1/proposals/p1').set(normal));
    delete normal.suggestedDay;
    await assertSucceeds(db('beto').doc('groups/g1/proposals/p1').set(normal));
  });

  it('cargar dos veces el mismo documento choca (no duplica ni pisa)', async () => {
    await assertSucceeds(db('ana').doc(PATH).set(seedProposal('ana')));
    await assertFails(db('olga').doc(PATH).set(seedProposal('olga')));
  });
});

describe('quitar y restaurar el ejemplo (ITIN-08.4)', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const past = new Date(Date.now() - 60 * 60 * 1000);
      await ctx
        .firestore()
        .doc(PATH)
        .set(seedProposal('ana', { createdAt: past, updatedAt: past }));
    });
  });

  it('cualquier organizadora la quita, aunque la haya cargado otra', async () => {
    await assertSucceeds(
      db('olga').doc(PATH).update({ deletedAt: serverTime(), updatedAt: serverTime() }),
    );
  });

  it('y la restaura', async () => {
    await assertSucceeds(
      db('olga').doc(PATH).update({ deletedAt: serverTime(), updatedAt: serverTime() }),
    );
    await assertSucceeds(db('olga').doc(PATH).update({ deletedAt: null, updatedAt: serverTime() }));
  });

  it('un miembro que no es organizador, no', async () => {
    await assertFails(
      db('beto').doc(PATH).update({ deletedAt: serverTime(), updatedAt: serverTime() }),
    );
  });

  it('solo con la hora del servidor', async () => {
    await assertFails(
      db('olga').doc(PATH).update({ deletedAt: clientTime(), updatedAt: serverTime() }),
    );
  });

  it('sin colar otros cambios', async () => {
    await assertFails(
      db('olga')
        .doc(PATH)
        .update({ deletedAt: serverTime(), updatedAt: serverTime(), title: 'Otra' }),
    );
  });

  it('el camino de quitar en bloque no sirve para propuestas normales de otros', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const past = new Date(Date.now() - 60 * 60 * 1000);
      await ctx
        .firestore()
        .doc('groups/g1/proposals/p1')
        .set({
          ...seedProposal('beto', { createdAt: past, updatedAt: past }),
          source: 'user',
          votes: { beto: 1 },
        });
    });
    await assertFails(
      db('olga')
        .doc('groups/g1/proposals/p1')
        .update({ deletedAt: serverTime(), updatedAt: serverTime() }),
    );
  });

  it('el grupo vota las del ejemplo igual que las demás', async () => {
    await assertSucceeds(db('beto').doc(PATH).update({ 'votes.beto': 1 }));
  });
});
