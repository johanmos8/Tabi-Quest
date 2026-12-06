import { useEffect, useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { DataError, Group, Member } from '@data/index';

export type GroupState =
  | { status: 'loading' }
  | { status: 'ready'; group: Group | null; members: Member[] }
  | { status: 'error'; error: DataError };

/** Grupo y miembros en tiempo real (T-016). `permission-denied` si no eres miembro. */
export function useGroup(groupId: string): GroupState {
  const { groups } = useAppContainer();
  const [group, setGroup] = useState<{ id: string; value: Group | null } | null>(null);
  const [members, setMembers] = useState<{ id: string; value: Member[] } | null>(null);
  const [error, setError] = useState<{ id: string; value: DataError } | null>(null);

  useEffect(() => {
    const fail = (value: DataError) => setError({ id: groupId, value });
    const stopGroup = groups.subscribe(groupId, {
      next: (value) => setGroup({ id: groupId, value }),
      error: fail,
    });
    const stopMembers = groups.subscribeMembers(groupId, {
      next: (value) => setMembers({ id: groupId, value }),
      error: fail,
    });
    return () => {
      stopGroup();
      stopMembers();
    };
  }, [groups, groupId]);

  if (error?.id === groupId) return { status: 'error', error: error.value };
  if (group?.id !== groupId || members?.id !== groupId) return { status: 'loading' };
  return { status: 'ready', group: group.value, members: members.value };
}
