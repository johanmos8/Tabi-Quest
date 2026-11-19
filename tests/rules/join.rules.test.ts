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
 * T-015 · ACC-02.3, 02.4, 02.6: unirse con código. Cada caso negativo cambia UNA sola cosa respecto del
 * batch válido, para que lo rechace la regla que dice probar (y no otra).
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-join');
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedGroup(env, 'g1', { ana: 'owner', beto: 'member' }, 'K7MPQ2');
});
afterAll(async () => {
  await env?.cleanup();
});

interface JoinOptions {
  uid?: string;
  memberUid?: string;
  member?: Record<string, unknown>;
  increment?: number | null;
  withMember?: boolean;
}

/** Lo que hace GroupRepository.join: miembro nuevo + memberCount + 1, en un batch. */
function joinBatch(opts: JoinOptions = {}) {
  const { uid = 'carlos', memberUid = uid, increment = 1, withMember = true } = opts;
  const db = env.authenticatedContext(uid).firestore();
  const batch = db.batch();
  if (withMember) {
    batch.set(db.doc(`groups/g1/members/${memberUid}`), {
      role: 'member',
      nickname: 'Carlos',
      avatarId: 'zorro-3',
      status: 'active',
      inviteCode: 'K7MPQ2',
      joinedAt: serverTime(),
      ...opts.member,
    });
  }
  if (increment !== null) {
    batch.update(db.doc('groups/g1'), {
      memberCount: firebase.firestore.FieldValue.increment(increment),
    });
  }
  return batch.commit();
}

describe('unirse con código (T-015)', () => {
  it('con el código vigente entra como miembro, suma 1 y ya puede leer el grupo', async () => {
    await assertSucceeds(joinBatch());
    const db = env.authenticatedContext('carlos').firestore();
    const group = await assertSucceeds(db.doc('groups/g1').get());
    expect(group.data()?.memberCount).toBe(3);
  });

  it('falla con un código viejo (regenerado), ACC-02.4', async () => {
    await assertFails(joinBatch({ member: { inviteCode: 'ZZZZZ2' } }));
  });

  it('falla si el grupo ya tiene 12, ACC-02.6', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('groups/g1').update({ memberCount: 12 });
    });
    await assertFails(joinBatch());
  });

  it('con 11 todavía se puede (el 12.º entra)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('groups/g1').update({ memberCount: 11 });
    });
    await assertSucceeds(joinBatch());
  });

  it('falla si se autoasigna el rol de organizador', async () => {
    await assertFails(joinBatch({ member: { role: 'owner' } }));
  });

  it('falla sin incrementar memberCount', async () => {
    await assertFails(joinBatch({ increment: null }));
  });

  it('falla si incrementa de a 2', async () => {
    await assertFails(joinBatch({ increment: 2 }));
  });

  it('falla si solo incrementa, sin crear su miembro', async () => {
    await assertFails(joinBatch({ withMember: false }));
  });

  it('falla si crea el miembro de otra persona', async () => {
    await assertFails(joinBatch({ memberUid: 'dani' }));
  });

  it('falla con un apodo inválido o campos extra', async () => {
    await assertFails(joinBatch({ member: { nickname: 'C' } }));
    await assertFails(joinBatch({ member: { admin: true } }));
  });

  it('un miembro que ya está no puede volver a unirse ni inflar memberCount', async () => {
    await assertFails(joinBatch({ uid: 'beto' }));
    await assertFails(joinBatch({ uid: 'beto', withMember: false }));
  });

  it('sin sesión no se une', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(db.doc('groups/g1/members/carlos').set({ role: 'member' }));
  });

  it('nadie puede listar los códigos para buscar grupos', async () => {
    await assertFails(
      env.authenticatedContext('carlos').firestore().collection('inviteCodes').get(),
    );
  });
});
