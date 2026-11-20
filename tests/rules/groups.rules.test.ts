import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { groupDoc, memberDoc, clientTime, rulesEnv, seedGroup } from './helpers';

/** T-014 · ACC-01, NFR-07: crear grupo, leerlo solo si eres miembro y códigos de invitación. */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-groups');
});
beforeEach(async () => {
  await env.clearFirestore();
});
afterAll(async () => {
  await env?.cleanup();
});

/** Lo que hace GroupRepository.create: grupo + organizador + código, en un batch. */
function createGroupBatch(
  uid: string,
  opts: {
    gid?: string;
    code?: string;
    group?: Record<string, unknown>;
    member?: Record<string, unknown> | null;
    invite?: Record<string, unknown> | null;
  } = {},
) {
  const { gid = 'g1', code = 'K7MPQ2' } = opts;
  const db = env.authenticatedContext(uid).firestore();
  const batch = db.batch();
  batch.set(db.doc(`groups/${gid}`), groupDoc(uid, code, opts.group));
  if (opts.member !== null)
    batch.set(db.doc(`groups/${gid}/members/${uid}`), memberDoc('owner', 'Ana', opts.member));
  if (opts.invite !== null)
    batch.set(db.doc(`inviteCodes/${code}`), opts.invite ?? { groupId: gid });
  return batch.commit();
}

describe('crear grupo (T-014)', () => {
  it('el creador crea grupo, organizador y código en un batch, y queda como owner', async () => {
    await assertSucceeds(createGroupBatch('ana'));
    const db = env.authenticatedContext('ana').firestore();
    const group = await assertSucceeds(db.doc('groups/g1').get());
    expect(group.data()).toMatchObject({ ownerIds: ['ana'], memberCount: 1 });
    const me = await assertSucceeds(db.doc('groups/g1/members/ana').get());
    expect(me.data()?.role).toBe('owner');
  });

  it('un tercero no puede leer el grupo ni sus miembros', async () => {
    await createGroupBatch('ana');
    const beto = env.authenticatedContext('beto').firestore();
    await assertFails(beto.doc('groups/g1').get());
    await assertFails(beto.doc('groups/g1/members/ana').get());
    await assertFails(beto.collection('groups/g1/members').get());
    await assertFails(env.unauthenticatedContext().firestore().doc('groups/g1').get());
  });

  it.each([
    ['sin el documento del organizador', { member: null }],
    ['sin la entrada de inviteCodes', { invite: null }],
    ['con el código apuntando a otro grupo', { invite: { groupId: 'otro' } }],
    ['con otros dueños', { group: { ownerIds: ['ana', 'beto'] } }],
    ['con memberCount distinto de 1', { group: { memberCount: 2 } }],
    ['con un código con caracteres ambiguos', { code: 'K7MPQO', group: { inviteCode: 'K7MPQO' } }],
    ['con fecha del cliente en vez del servidor', { group: { createdAt: clientTime() } }],
    ['con un nombre vacío', { group: { name: '' } }],
    ['con un nombre de más de 40 caracteres', { group: { name: 'a'.repeat(41) } }],
    ['con campos extra', { group: { admin: true } }],
    ['con el organizador como "member"', { member: { role: 'member' } }],
    ['con un apodo de 1 carácter', { member: { nickname: 'A' } }],
  ])('falla %s', async (_name, opts) => {
    await assertFails(createGroupBatch('ana', opts as never));
  });

  it('nadie puede crear un grupo sin sesión', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(db.doc('groups/g1').set(groupDoc('ana', 'K7MPQ2')));
  });

  it('no se puede autoproclamar organizador de un grupo existente', async () => {
    await createGroupBatch('ana');
    const beto = env.authenticatedContext('beto').firestore();
    await assertFails(beto.doc('groups/g1/members/beto').set(memberDoc('owner', 'Beto')));
    await assertFails(beto.doc('groups/g1/members/beto').set(memberDoc('member', 'Beto')));
  });

  it('un código ya usado no se puede reutilizar para otro grupo', async () => {
    await createGroupBatch('ana');
    await assertFails(createGroupBatch('beto', { gid: 'g2' }));
  });
});

describe('editar grupo y miembros', () => {
  beforeEach(async () => {
    await seedGroup(env, 'g1', { ana: 'owner', beto: 'member' });
  });

  it('el organizador cambia el nombre y el viaje; un miembro no', async () => {
    const ana = env.authenticatedContext('ana').firestore();
    await assertSucceeds(
      ana.doc('groups/g1').update({ name: 'Tabi 2027', 'trip.durationDays': 14 }),
    );
    const beto = env.authenticatedContext('beto').firestore();
    await assertFails(beto.doc('groups/g1').update({ name: 'Mío' }));
  });

  it('ni el organizador cambia dueños, memberCount ni createdAt directamente', async () => {
    const ana = env.authenticatedContext('ana').firestore();
    await assertFails(ana.doc('groups/g1').update({ ownerIds: ['ana', 'beto'] }));
    await assertFails(ana.doc('groups/g1').update({ memberCount: 3 }));
    await assertFails(ana.doc('groups/g1').update({ createdAt: clientTime() }));
  });

  it('cambiar el código exige la nueva entrada de inviteCodes en el mismo batch', async () => {
    const ana = env.authenticatedContext('ana').firestore();
    await assertFails(ana.doc('groups/g1').update({ inviteCode: 'ZZZZZ2' }));
    const batch = ana.batch();
    batch.update(ana.doc('groups/g1'), { inviteCode: 'ZZZZZ2' });
    batch.set(ana.doc('inviteCodes/ZZZZZ2'), { groupId: 'g1' });
    await assertSucceeds(batch.commit());
  });

  it('cada miembro edita su apodo y avatar, pero no su rol', async () => {
    const beto = env.authenticatedContext('beto').firestore();
    await assertSucceeds(beto.doc('groups/g1/members/beto').update({ nickname: 'Betico' }));
    await assertFails(beto.doc('groups/g1/members/beto').update({ role: 'owner' }));
    await assertFails(beto.doc('groups/g1/members/beto').update({ nickname: 'B' }));
    await assertFails(beto.doc('groups/g1/members/ana').update({ nickname: 'Hackeada' }));
  });

  it('el organizador puede cambiar el rol de un miembro', async () => {
    const ana = env.authenticatedContext('ana').firestore();
    await assertSucceeds(ana.doc('groups/g1/members/beto').update({ role: 'owner' }));
  });
});

describe('inviteCodes (ACC-02.4: no revela grupos)', () => {
  beforeEach(async () => {
    await seedGroup(env, 'g1', { ana: 'owner' });
  });

  it('con sesión se consulta un código exacto', async () => {
    const beto = env.authenticatedContext('beto').firestore();
    const snap = await assertSucceeds(beto.doc('inviteCodes/K7MPQ2').get());
    expect(snap.data()).toEqual({ groupId: 'g1' });
  });

  it('sin sesión no; y nadie puede listar los códigos', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('inviteCodes/K7MPQ2').get());
    await assertFails(env.authenticatedContext('beto').firestore().collection('inviteCodes').get());
  });

  it('no se puede crear un código que apunte a un grupo ajeno', async () => {
    const beto = env.authenticatedContext('beto').firestore();
    await assertFails(beto.doc('inviteCodes/AAAAA2').set({ groupId: 'g1' }));
  });
});
