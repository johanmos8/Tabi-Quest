import { collection, doc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore';
import { buildNewGroup } from '@domain/groups';
import { generateInviteCode } from '@domain/inviteCode';
import { DataError } from '@data/subscription';
import { parseGroup, parseMember, type GroupRepository } from '@data/groups';
import { ESTIMATE, subscribeDoc, subscribeQuery, writeResult } from './subscribe';

/** `GroupRepository` sobre Firestore (T-014). */
export function createFirestoreGroups(db: Firestore): GroupRepository {
  return {
    async create(input) {
      const inviteCode = generateInviteCode();
      const built = buildNewGroup({ ...input, inviteCode });
      if (!built.ok) throw new DataError('invalid-argument', built.error);

      // Id generado en el cliente: funciona sin red (design §5).
      const groupRef = doc(collection(db, 'groups'));
      const batch = writeBatch(db);
      batch.set(groupRef, { ...built.value.group, createdAt: serverTimestamp() });
      batch.set(doc(groupRef, 'members', input.creatorUid), {
        ...built.value.owner,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inviteCodes', inviteCode), { groupId: groupRef.id });

      return writeResult({ groupId: groupRef.id, inviteCode }, batch.commit());
    },

    subscribe(groupId, callbacks) {
      return subscribeDoc(
        doc(db, 'groups', groupId),
        (snap) => (snap.exists() ? parseGroup(snap.id, snap.data(ESTIMATE)) : null),
        callbacks,
      );
    },

    subscribeMembers(groupId, callbacks) {
      return subscribeQuery(
        collection(db, 'groups', groupId, 'members'),
        (snap) => parseMember(snap.id, snap.data(ESTIMATE)),
        callbacks,
      );
    },
  };
}
