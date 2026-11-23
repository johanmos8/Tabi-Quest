import { vi } from 'vitest';
import type { Group, GroupRepository, Member, SubscribeCallbacks } from '@data/index';

export const GROUP: Group = {
  id: 'g1',
  name: 'Los 6 a Japón',
  inviteCode: 'K7MPQ2',
  memberCount: 2,
  ownerIds: ['ana'],
  settings: { majority: null, guestsEnabled: false },
  trip: {
    durationDays: 15,
    cityIds: ['tokyo', 'kyoto'],
    startDate: null,
    currency: 'JPY',
    planningRate: null,
  },
  createdAt: 0,
};

export const MEMBERS: Member[] = [
  { uid: 'ana', role: 'owner', nickname: 'Ana', avatarId: 'sakura', status: 'active', joinedAt: 0 },
  {
    uid: 'beto',
    role: 'member',
    nickname: 'Beto',
    avatarId: 'yama',
    status: 'active',
    joinedAt: 0,
  },
];

/**
 * Grupos en memoria para tests de pantalla: el grupo `g1` con Ana (organizadora) y Beto.
 * `regenerateInviteCode` cambia el código y vuelve a emitir, como haría Firestore.
 */
export function createFakeGroups(group: Group | null = GROUP, members: Member[] = MEMBERS) {
  let current = group;
  const listeners = new Set<SubscribeCallbacks<Group | null>>();

  const groups = {
    subscribe: vi.fn<GroupRepository['subscribe']>((_groupId, callbacks) => {
      listeners.add(callbacks);
      callbacks.next(current);
      return () => {
        listeners.delete(callbacks);
      };
    }),
    subscribeMembers: vi.fn<GroupRepository['subscribeMembers']>((_groupId, callbacks) => {
      callbacks.next(members);
      return () => undefined;
    }),
    regenerateInviteCode: vi.fn<GroupRepository['regenerateInviteCode']>(() => {
      const inviteCode = 'W8XYZ3';
      if (current) current = { ...current, inviteCode };
      listeners.forEach((l) => l.next(current));
      return Promise.resolve({ inviteCode });
    }),
  };
  return { groups };
}
