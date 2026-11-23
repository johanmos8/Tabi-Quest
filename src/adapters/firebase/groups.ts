import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  increment,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  buildJoinMember,
  buildNewGroup,
  INVALID_CODE_MESSAGE,
  JOIN_REJECTED_MESSAGE,
} from '@domain/groups';
import { generateInviteCode, isValidInviteCode, normalizeInviteCode } from '@domain/inviteCode';
import { DataError } from '@data/subscription';
import { parseGroup, parseMember, type GroupRepository } from '@data/groups';
import {
  ESTIMATE,
  localWriteApplied,
  subscribeDoc,
  subscribeQuery,
  toDataError,
  writeResult,
} from './subscribe';

/** `GroupRepository` sobre Firestore (T-014, T-015, T-016). */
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

      const commit = batch.commit();
      const written = writeResult({ groupId: groupRef.id, inviteCode }, commit);
      await localWriteApplied(groupRef);
      return written;
    },

    async join(rawCode, input) {
      const code = normalizeInviteCode(rawCode);
      if (!isValidInviteCode(code)) throw new DataError('not-found', INVALID_CODE_MESSAGE);
      const member = buildJoinMember(input);
      if (!member.ok) throw new DataError('invalid-argument', member.error);

      const invite = await getDocFromServer(doc(db, 'inviteCodes', code)).catch(
        (error: unknown) => {
          throw toDataError(error);
        },
      );
      const groupId: unknown = invite.data()?.groupId;
      if (!invite.exists() || typeof groupId !== 'string') {
        throw new DataError('not-found', INVALID_CODE_MESSAGE);
      }

      const groupRef = doc(db, 'groups', groupId);
      const memberRef = doc(groupRef, 'members', input.uid);

      // Abrir el link dos veces no debe fallar: si ya eres miembro, no se escribe nada. Si no lo eres,
      // las reglas niegan la lectura de tu propio documento, y eso también confirma que no lo eres.
      const already = await getDoc(memberRef).then(
        (snap) => snap.exists(),
        () => false,
      );
      if (already) return writeResult({ groupId, alreadyMember: true }, Promise.resolve());

      const batch = writeBatch(db);
      batch.set(memberRef, { ...member.value, inviteCode: code, joinedAt: serverTimestamp() });
      batch.update(groupRef, { memberCount: increment(1) });
      const pending = batch.commit();
      const commit = pending.catch((error: unknown) => {
        const mapped = toDataError(error);
        throw mapped.code === 'permission-denied'
          ? new DataError('permission-denied', JOIN_REJECTED_MESSAGE, { cause: error })
          : mapped;
      });
      const written = writeResult({ groupId, alreadyMember: false }, commit);
      await localWriteApplied(memberRef);
      return written;
    },

    async regenerateInviteCode(groupId) {
      const groupRef = doc(db, 'groups', groupId);
      // Del servidor: con el código de la caché podría borrarse uno que ya no es el vigente.
      const snap = await getDocFromServer(groupRef).catch((error: unknown) => {
        throw toDataError(error);
      });
      const old: unknown = snap.data()?.inviteCode;
      if (!snap.exists() || typeof old !== 'string') {
        throw new DataError('not-found', 'No encontramos el grupo.');
      }
      let inviteCode = generateInviteCode();
      while (inviteCode === old) inviteCode = generateInviteCode();

      const batch = writeBatch(db);
      batch.set(doc(db, 'inviteCodes', inviteCode), { groupId });
      batch.update(groupRef, { inviteCode });
      batch.delete(doc(db, 'inviteCodes', old));
      await batch.commit().catch((error: unknown) => {
        throw toDataError(error);
      });
      return { inviteCode };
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
