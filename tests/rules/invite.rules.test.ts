import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-016 · ACC-02.5: regenerar el código invalida el anterior al instante y no afecta a los miembros.
 * Cada caso negativo cambia UNA sola cosa respecto del batch válido.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-invite');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', beto: 'member' }, 'K7MPQ2');
  await seedGroup(env, 'g2', { dani: 'owner' }, 'M3NPQ4');
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();

interface RegenerateOptions {
  uid?: string;
  next?: string;
  groupCode?: string;
  deleteOld?: string | null;
  createNew?: boolean;
}

/** Lo que hace GroupRepository.regenerateInviteCode: código nuevo + grupo al nuevo + borrar el viejo. */
function regenerate(opts: RegenerateOptions = {}) {
  const { uid = 'ana', next = 'W8XYZ3', groupCode = next, createNew = true } = opts;
  const deleteOld = opts.deleteOld === undefined ? 'K7MPQ2' : opts.deleteOld;
  const d = db(uid);
  const batch = d.batch();
  if (createNew) batch.set(d.doc(`inviteCodes/${next}`), { groupId: 'g1' });
  batch.update(d.doc('groups/g1'), { inviteCode: groupCode });
  if (deleteOld) batch.delete(d.doc(`inviteCodes/${deleteOld}`));
  return batch.commit();
}

/** Lo que hace GroupRepository.join con `code`. */
function join(uid: string, code: string) {
  const d = db(uid);
  const batch = d.batch();
  batch.set(d.doc(`groups/g1/members/${uid}`), {
    role: 'member',
    nickname: 'Carlos',
    avatarId: 'zorro-3',
    status: 'active',
    inviteCode: code,
    joinedAt: serverTime(),
  });
  batch.update(d.doc('groups/g1'), { memberCount: firebase.firestore.FieldValue.increment(1) });
  return batch.commit();
}

describe('regenerar el código (T-016)', () => {
  it('el organizador lo regenera: el viejo deja de existir y el nuevo apunta al grupo', async () => {
    await assertSucceeds(regenerate());
    const old = await assertSucceeds(db('carlos').doc('inviteCodes/K7MPQ2').get());
    expect(old.exists).toBe(false);
    const fresh = await assertSucceeds(db('carlos').doc('inviteCodes/W8XYZ3').get());
    expect(fresh.data()).toEqual({ groupId: 'g1' });
  });

  it('unirse con el código viejo falla y con el nuevo funciona', async () => {
    await assertSucceeds(regenerate());
    await assertFails(join('carlos', 'K7MPQ2'));
    await assertSucceeds(join('carlos', 'W8XYZ3'));
  });

  it('los miembros de antes conservan el acceso', async () => {
    await assertSucceeds(regenerate());
    await assertSucceeds(db('beto').doc('groups/g1').get());
    await assertSucceeds(db('beto').collection('groups/g1/members').get());
  });

  it('un miembro no puede regenerarlo', async () => {
    await assertFails(regenerate({ uid: 'beto' }));
  });

  it('nadie borra el código vigente (el grupo sigue apuntando a él)', async () => {
    await assertFails(db('ana').doc('inviteCodes/K7MPQ2').delete());
  });

  it('el grupo no puede quedar apuntando a un código que no existe', async () => {
    await assertFails(regenerate({ createNew: false }));
  });

  it('no se borra el código de otro grupo', async () => {
    await assertFails(regenerate({ deleteOld: 'M3NPQ4' }));
  });

  it('el organizador de otro grupo no borra este código', async () => {
    await assertSucceeds(regenerate({ deleteOld: null }));
    // K7MPQ2 quedó huérfano (ya no es el vigente), pero solo lo borra un organizador de g1.
    await assertFails(db('dani').doc('inviteCodes/K7MPQ2').delete());
    await assertSucceeds(db('ana').doc('inviteCodes/K7MPQ2').delete());
  });
});
