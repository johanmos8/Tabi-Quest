import type { MemberRole, NewGroupDoc, NewMemberDoc } from '@domain/groups';
import {
  toMillis,
  type SubscribeCallbacks,
  type Unsubscribe,
  type WriteResult,
} from './subscription';

/** Grupo y miembros tal como los ve la app (T-014). */
export interface Group extends NewGroupDoc {
  id: string;
  createdAt: number | null;
}

export interface Member extends NewMemberDoc {
  uid: string;
  joinedAt: number | null;
}

export interface CreateGroupInput {
  name: string;
  creatorUid: string;
  nickname: string;
  avatarId: string;
}

export interface JoinGroupInput {
  uid: string;
  nickname: string;
  avatarId: string;
}

export interface GroupRepository {
  /** Crea grupo, organizador y código de invitación en un batch (T-014). Rechaza con `invalid-argument`. */
  create(input: CreateGroupInput): Promise<WriteResult<{ groupId: string; inviteCode: string }>>;
  /**
   * Une al usuario con un código (T-015): su miembro + `memberCount` + 1 en un batch. Necesita red para
   * consultar el código. Si ya era miembro, no escribe nada (`alreadyMember: true`). Rechaza con
   * `not-found` (código inválido o vencido) o `invalid-argument` (apodo); `committed` falla con
   * `permission-denied` si el servidor la rechaza (código regenerado mientras tanto o grupo lleno).
   */
  join(
    code: string,
    input: JoinGroupInput,
  ): Promise<WriteResult<{ groupId: string; alreadyMember: boolean }>>;
  /**
   * Regenera el código (T-016 · ACC-02.5), solo el organizador: el grupo pasa al nuevo y el viejo se
   * borra en el mismo batch. Necesita red y espera al servidor antes de mostrar el nuevo (con un código
   * solo en la caché nadie podría unirse). Rechaza con `unavailable` sin red o `permission-denied`.
   */
  regenerateInviteCode(groupId: string): Promise<{ inviteCode: string }>;
  /** Emite null si el grupo no existe; `permission-denied` si no eres miembro. */
  subscribe(groupId: string, callbacks: SubscribeCallbacks<Group | null>): Unsubscribe;
  subscribeMembers(groupId: string, callbacks: SubscribeCallbacks<Member[]>): Unsubscribe;
}

const ROLES: readonly MemberRole[] = ['owner', 'member', 'guest'];

/** Valida `groups/{gid}`. Devuelve null si faltan los campos que la app necesita. */
export function parseGroup(id: string, data: unknown): Group | null {
  if (!isRecord(data)) return null;
  const { name, inviteCode, memberCount, ownerIds, settings, trip, createdAt } = data;
  if (typeof name !== 'string' || typeof inviteCode !== 'string') return null;
  if (typeof memberCount !== 'number' || !Array.isArray(ownerIds) || !isRecord(trip)) return null;
  const s = isRecord(settings) ? settings : {};
  return {
    id,
    name,
    inviteCode,
    memberCount,
    ownerIds: ownerIds.filter((u): u is string => typeof u === 'string'),
    settings: {
      majority: typeof s.majority === 'number' ? s.majority : null,
      guestsEnabled: s.guestsEnabled === true,
    },
    trip: {
      durationDays: typeof trip.durationDays === 'number' ? trip.durationDays : 15,
      cityIds: Array.isArray(trip.cityIds)
        ? trip.cityIds.filter((c): c is string => typeof c === 'string')
        : [],
      startDate: typeof trip.startDate === 'string' ? trip.startDate : null,
      currency: 'JPY',
      planningRate: isRecord(trip.planningRate)
        ? {
            ...(typeof trip.planningRate.jpyToCop === 'number' && {
              jpyToCop: trip.planningRate.jpyToCop,
            }),
            ...(typeof trip.planningRate.jpyToUsd === 'number' && {
              jpyToUsd: trip.planningRate.jpyToUsd,
            }),
          }
        : null,
    },
    createdAt: toMillis(createdAt),
  };
}

/** Valida `groups/{gid}/members/{uid}`. */
export function parseMember(uid: string, data: unknown): Member | null {
  if (!isRecord(data)) return null;
  const { role, nickname, avatarId, joinedAt } = data;
  if (!ROLES.includes(role as MemberRole) || typeof nickname !== 'string') return null;
  return {
    uid,
    role: role as MemberRole,
    nickname,
    avatarId: typeof avatarId === 'string' ? avatarId : '',
    status: 'active',
    joinedAt: toMillis(joinedAt),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
