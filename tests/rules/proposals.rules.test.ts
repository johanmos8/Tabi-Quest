import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { clientTime, rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-019 · PLAN-01, PLAN-03, PLAN-04.6, design §3.2 y §4.1. Grupo de prueba: ana (organizadora),
 * beto y eva (miembros), carlos (invitado de solo lectura); dani no es del grupo.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-proposals');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', beto: 'member', eva: 'member', carlos: 'guest' });
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();
const PATH = 'groups/g1/proposals/p1';

/** Lo que escribe ProposalRepository.create. */
function newProposal(authorId: string, overrides: Record<string, unknown> = {}) {
  return {
    authorId,
    title: 'Fushimi Inari al amanecer',
    category: 'temple',
    cityId: 'kyoto',
    costJpy: 0,
    link: 'https://maps.app.goo.gl/abc123',
    note: null,
    votes: { [authorId]: 1 },
    manualStatus: null,
    settledStatus: null,
    source: 'user',
    createdAt: serverTime(),
    updatedAt: serverTime(),
    deletedAt: null,
    ...overrides,
  };
}

/**
 * Siembra con fechas claramente en el pasado: si se sembrara con la hora del servidor, una edición
 * inmediata "sin updatedAt" podría caer en el mismo milisegundo y coincidir con request.time, y el test
 * negativo pasaría o fallaría al azar (pasó: era intermitente).
 */
async function seedProposal(overrides: Record<string, unknown> = {}) {
  const past = new Date(Date.now() - 60 * 60 * 1000);
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx
      .firestore()
      .doc(PATH)
      .set(newProposal('beto', { createdAt: past, updatedAt: past, ...overrides }));
  });
}

describe('crear propuestas', () => {
  it('un miembro crea su propuesta con su voto "Quiero" (PLAN-01.7, 03.5)', async () => {
    await assertSucceeds(db('beto').doc(PATH).set(newProposal('beto')));
  });

  it('la organizadora puede cargar propuestas del itinerario de ejemplo (source "seed")', async () => {
    await assertSucceeds(
      db('ana')
        .doc(PATH)
        .set(newProposal('ana', { source: 'seed' })),
    );
  });

  it.each([
    // Solo cambia el autor: el voto sigue siendo el propio, para que lo rechace la regla de autoría.
    ['a nombre de otro autor', 'beto', { authorId: 'ana' }],
    ['con el voto de otra persona', 'beto', { votes: { beto: 1, eva: 1 } }],
    ['sin el voto del autor', 'beto', { votes: {} }],
    ['con el voto del autor en "Paso"', 'beto', { votes: { beto: -1 } }],
    ['como "seed" sin ser organizador', 'beto', { source: 'seed' }],
    ['con categoría inventada', 'beto', { category: 'karaoke' }],
    ['con título vacío', 'beto', { title: '' }],
    ['con título de 121 caracteres', 'beto', { title: 'a'.repeat(121) }],
    ['con costo negativo', 'beto', { costJpy: -1 }],
    ['con costo con decimales', 'beto', { costJpy: 10.5 }],
    ['con un link que no es http(s)', 'beto', { link: 'javascript:alert(1)' }],
    ['con fecha del cliente', 'beto', { createdAt: clientTime() }],
    ['ya asentada como aprobada', 'beto', { settledStatus: 'approved' }],
    ['con estado manual', 'beto', { manualStatus: 'approved' }],
    ['ya borrada', 'beto', { deletedAt: serverTime() }],
    ['con campos extra', 'beto', { score: 99 }],
  ])('falla %s', async (_name, uid, overrides) => {
    await assertFails(db(uid).doc(PATH).set(newProposal(uid, overrides)));
  });

  it('un invitado de solo lectura y alguien de fuera no pueden crear', async () => {
    await assertFails(db('carlos').doc(PATH).set(newProposal('carlos')));
    await assertFails(db('dani').doc(PATH).set(newProposal('dani')));
  });
});

describe('leer propuestas (NFR-07)', () => {
  it('miembros e invitados leen; alguien de fuera no', async () => {
    await seedProposal();
    await assertSucceeds(db('eva').doc(PATH).get());
    await assertSucceeds(db('carlos').collection('groups/g1/proposals').get());
    await assertFails(db('dani').doc(PATH).get());
    await assertFails(env.unauthenticatedContext().firestore().doc(PATH).get());
  });
});

describe('votar (PLAN-03, design §5.2)', () => {
  beforeEach(() => seedProposal());

  it('cada miembro vota y cambia solo su propia clave', async () => {
    await assertSucceeds(db('eva').doc(PATH).update({ 'votes.eva': -1 }));
    await assertSucceeds(db('eva').doc(PATH).update({ 'votes.eva': 0 }));
    await assertSucceeds(db('ana').doc(PATH).update({ 'votes.ana': 1 }));
  });

  it('nadie toca el voto de otro, aunque ya haya votado', async () => {
    // Eva vota primero: así lo único que puede rechazar lo siguiente es la regla "solo tu clave".
    await assertSucceeds(db('eva').doc(PATH).update({ 'votes.eva': 1 }));
    await assertFails(db('eva').doc(PATH).update({ 'votes.beto': -1 }));
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': 0, 'votes.beto': -1 }));
  });

  it('nadie vota con valores inválidos', async () => {
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': 2 }));
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': '1' }));
  });

  it('un voto no puede colar otros cambios', async () => {
    await assertFails(db('eva').doc(PATH).update({ 'votes.eva': 1, title: 'Otra cosa' }));
  });

  it('un invitado de solo lectura no vota', async () => {
    await assertFails(db('carlos').doc(PATH).update({ 'votes.carlos': 1 }));
  });
});

describe('editar y borrar', () => {
  beforeEach(() => seedProposal());

  it('el autor edita sus campos con la hora del servidor', async () => {
    await assertSucceeds(
      db('beto').doc(PATH).update({ title: 'Fushimi Inari', updatedAt: serverTime() }),
    );
  });

  it('el autor no edita sin updatedAt del servidor, ni cambia el autor o el estado manual', async () => {
    await assertFails(db('beto').doc(PATH).update({ title: 'Fushimi Inari' }));
    await assertFails(db('beto').doc(PATH).update({ authorId: 'eva', updatedAt: serverTime() }));
    await assertFails(
      db('beto').doc(PATH).update({ manualStatus: 'approved', updatedAt: serverTime() }),
    );
  });

  it('otro miembro no edita una propuesta ajena', async () => {
    await assertFails(db('eva').doc(PATH).update({ title: 'Mía', updatedAt: serverTime() }));
  });

  it('la organizadora fija el estado manual con registro de quién y cuándo (PLAN-04.5)', async () => {
    const override = (extra: Record<string, unknown>) => ({
      manualStatus: 'approved',
      manualBy: 'ana',
      manualAt: serverTime(),
      updatedAt: serverTime(),
      ...extra,
    });
    // Primero los negativos, sobre el documento recién sembrado (sin manualBy previo): cada uno cambia
    // una sola cosa respecto del válido. Si corrieran después de un override válido, el manualBy anterior
    // se conservaría y el caso "sin registro" pasaría por la razón equivocada.
    await assertFails(
      db('ana')
        .doc(PATH)
        .update(override({ manualStatus: 'quizás' })),
    );
    await assertFails(
      db('ana')
        .doc(PATH)
        .update(override({ manualBy: 'beto' })),
    );
    await assertFails(
      db('ana')
        .doc(PATH)
        .update(override({ manualAt: clientTime() })),
    );
    const withoutActor = {
      manualStatus: 'approved',
      manualAt: serverTime(),
      updatedAt: serverTime(),
    };
    await assertFails(db('ana').doc(PATH).update(withoutActor));

    await assertSucceeds(db('ana').doc(PATH).update(override({})));
    await assertSucceeds(
      db('ana')
        .doc(PATH)
        .update(override({ manualStatus: null })),
    );
    await assertSucceeds(
      db('ana')
        .doc(PATH)
        .update(override({ manualStatus: 'open' })),
    );
  });

  it('borrado lógico sí; borrado real nunca', async () => {
    await assertSucceeds(
      db('beto').doc(PATH).update({ deletedAt: serverTime(), updatedAt: serverTime() }),
    );
    await assertFails(db('beto').doc(PATH).delete());
    await assertFails(db('ana').doc(PATH).delete());
  });
});

describe('asentar el resultado (PLAN-04.6, T-025)', () => {
  beforeEach(() => seedProposal());

  /** Lo que hace ProposalRepository.settle: evento del feed + settledStatus, en un batch. */
  function settle(uid: string, status: string, opts: { eventId?: string; extra?: object } = {}) {
    const store = db(uid);
    const batch = store.batch();
    const type = status === 'approved' ? 'proposal-approved' : 'proposal-discarded';
    batch.set(store.doc(`groups/g1/feed/${opts.eventId ?? `${status}_p1`}`), {
      type,
      refId: 'p1',
      actorId: null,
      at: serverTime(),
      data: {},
    });
    batch.update(store.doc(PATH), { settledStatus: status, ...opts.extra });
    return batch.commit();
  }

  it('cualquier miembro lo asienta con su evento, una sola vez', async () => {
    await assertSucceeds(settle('eva', 'approved'));
    await assertFails(settle('beto', 'discarded'));
  });

  it('sin el evento del feed en el mismo batch, no', async () => {
    await assertFails(db('eva').doc(PATH).update({ settledStatus: 'approved' }));
  });

  it('con el evento equivocado (otro resultado u otro id), no', async () => {
    await assertFails(settle('eva', 'approved', { eventId: 'discarded_p1' }));
    await assertFails(settle('eva', 'approved', { eventId: 'approved_otra' }));
  });

  it('solo con "approved" o "discarded", y sin colar otros cambios', async () => {
    await assertFails(db('eva').doc(PATH).update({ settledStatus: 'open' }));
    await assertFails(settle('eva', 'approved', { extra: { 'votes.eva': 1 } }));
  });

  it('un invitado no lo asienta', async () => {
    await assertFails(settle('carlos', 'approved'));
  });
});
