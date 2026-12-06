import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

/** Utilidades de los tests de reglas (design §11). Cada archivo usa su propio projectId. */
export async function rulesEnv(projectId: string): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
}

export const serverTime = () => firebase.firestore.FieldValue.serverTimestamp();

export const CITY_IDS = ['tokyo', 'hakone', 'kyoto', 'nara', 'osaka', 'hiroshima'];

/** Documento de grupo válido, como lo arma src/domain/groups.ts. */
export function groupDoc(
  ownerUid: string,
  inviteCode: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    name: 'Japón 2027',
    inviteCode,
    memberCount: 1,
    ownerIds: [ownerUid],
    settings: { majority: null, guestsEnabled: false },
    trip: {
      durationDays: 15,
      cityIds: CITY_IDS,
      startDate: null,
      currency: 'JPY',
      planningRate: null,
    },
    createdAt: serverTime(),
    ...overrides,
  };
}

export function memberDoc(role: string, nickname: string, overrides: Record<string, unknown> = {}) {
  return {
    role,
    nickname,
    avatarId: 'zorro-1',
    status: 'active',
    joinedAt: serverTime(),
    ...overrides,
  };
}

/**
 * Siembra un grupo con miembros saltándose las reglas (para probar otras colecciones antes de que
 * exista "unirse con código", T-015).
 */
export async function seedGroup(
  env: RulesTestEnvironment,
  gid: string,
  members: Record<string, 'owner' | 'member' | 'guest'>,
  inviteCode = 'K7MPQ2',
) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const owners = Object.entries(members)
      .filter(([, r]) => r === 'owner')
      .map(([u]) => u);
    await db.doc(`groups/${gid}`).set(
      groupDoc(owners[0] ?? 'nadie', inviteCode, {
        ownerIds: owners,
        memberCount: Object.keys(members).length,
      }),
    );
    await db.doc(`inviteCodes/${inviteCode}`).set({ groupId: gid });
    for (const [uid, role] of Object.entries(members)) {
      await db.doc(`groups/${gid}/members/${uid}`).set(memberDoc(role, uid));
    }
  });
}

/**
 * "Hora del cliente" para los casos negativos que verifican `== request.time`. Va una hora en el pasado:
 * el emulador corre en la misma máquina, y con `new Date()` a veces coincide en el mismo milisegundo con
 * la hora del servidor y el test negativo pasaba al azar.
 */
export const clientTime = () => new Date(Date.now() - 60 * 60 * 1000);
