import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { AVATAR_IDS } from '../../src/domain/profile';
import { clientTime, rulesEnv, seedGroup, serverTime } from './helpers';

/**
 * T-013 · ACC-03.3: `users/{uid}` solo lo lee y escribe su dueño. Cada caso negativo cambia UNA sola
 * cosa respecto del válido.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await rulesEnv('demo-tabi-quest-profile');
});
beforeEach(async () => {
  await env.clearFirestore();
});
afterAll(async () => {
  await env?.cleanup();
});

const db = (uid: string) => env.authenticatedContext(uid).firestore();

/** Lo que escribe ProfileRepository.save. */
function profile(overrides: Record<string, unknown> = {}) {
  return { nickname: 'Ana', avatarId: 'sakura', updatedAt: serverTime(), ...overrides };
}

async function seedAna() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const past = new Date(Date.now() - 60 * 60 * 1000);
    await ctx
      .firestore()
      .doc('users/ana')
      .set(profile({ updatedAt: past }));
  });
}

describe('escribir el perfil', () => {
  it('cada quien crea y actualiza su propio perfil', async () => {
    await assertSucceeds(db('ana').doc('users/ana').set(profile()));
    await assertSucceeds(
      db('ana')
        .doc('users/ana')
        .set(profile({ avatarId: 'nami' }), { merge: true }),
    );
  });

  it('nadie escribe el perfil de otro', async () => {
    await assertFails(db('beto').doc('users/ana').set(profile()));
    await seedAna();
    await assertFails(
      db('beto').doc('users/ana').update({ nickname: 'Beto', updatedAt: serverTime() }),
    );
  });

  it('sin sesión, no', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('users/ana').set(profile()));
  });

  it.each<[string, Record<string, unknown>]>([
    ['con apodo de 1 carácter', { nickname: 'A' }],
    ['con apodo de 21 caracteres', { nickname: 'a'.repeat(21) }],
    ['con apodo que no es texto', { nickname: 42 }],
    ['con un avatar que no es de la app', { avatarId: 'pikachu' }],
    ['con fecha del cliente', { updatedAt: clientTime() }],
    ['con campos extra', { role: 'admin' }],
  ])('falla %s', async (_name, overrides) => {
    await assertFails(db('ana').doc('users/ana').set(profile(overrides)));
  });

  it('falla sin avatar', async () => {
    const data: Record<string, unknown> = profile();
    delete data.avatarId;
    await assertFails(db('ana').doc('users/ana').set(data));
  });

  it('acepta cada uno de los 12 avatares del dominio (la lista de las reglas coincide)', async () => {
    for (const avatarId of AVATAR_IDS) {
      await assertSucceeds(db('ana').doc('users/ana').set(profile({ avatarId })));
    }
  });

  it('nadie borra un perfil', async () => {
    await seedAna();
    await assertFails(db('ana').doc('users/ana').delete());
  });
});

describe('leer el perfil', () => {
  it('cada quien lee el suyo; nadie más', async () => {
    await seedAna();
    await assertSucceeds(db('ana').doc('users/ana').get());
    await assertFails(db('beto').doc('users/ana').get());
    await assertFails(env.unauthenticatedContext().firestore().doc('users/ana').get());
  });

  it('las subcolecciones siguen cerradas hasta su tarea', async () => {
    await assertFails(db('ana').doc('users/ana/devices/d1').set({ fcmToken: 'x' }));
  });
});

describe('grupo activo (T-014)', () => {
  beforeEach(async () => {
    await seedAna();
    await seedGroup(env, 'g1', { ana: 'owner' });
    await seedGroup(env, 'g2', { beto: 'owner' }, 'M3NPQ4');
  });

  /** Lo que escribe ProfileRepository.setActiveGroup (merge sobre el perfil). */
  const setActive = (uid: string, groupId: unknown) =>
    db(uid)
      .doc(`users/${uid}`)
      .set({ activeGroupId: groupId, updatedAt: serverTime() }, { merge: true });

  it('apunta a un grupo del que es miembro', async () => {
    await assertSucceeds(setActive('ana', 'g1'));
  });

  it('no a un grupo ajeno ni a uno que no existe', async () => {
    await assertFails(setActive('ana', 'g2'));
    await assertFails(setActive('ana', 'no-existe'));
  });

  it('ni con algo que no es un id', async () => {
    await assertFails(setActive('ana', 42));
  });

  it('puede quedar sin grupo', async () => {
    // Parte de un grupo, para que el cambio a null no pase por la regla de "no cambió".
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('users/ana').set({ activeGroupId: 'g1' }, { merge: true });
    });
    await assertSucceeds(setActive('ana', null));
  });

  it('editar apodo o avatar no vuelve a verificar el grupo (aunque ya no sea miembro)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('users/ana').set({ activeGroupId: 'g2' }, { merge: true });
    });
    await assertSucceeds(
      db('ana')
        .doc('users/ana')
        .set(profile({ avatarId: 'nami' }), { merge: true }),
    );
  });
});
