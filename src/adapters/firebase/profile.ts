import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { validateProfile } from '@domain/profile';
import { DataError } from '@data/subscription';
import { parseProfile, type ProfileRepository } from '@data/profile';
import { localWriteApplied, subscribeDoc, writeResult } from './subscribe';

/** `ProfileRepository` sobre Firestore (T-013). */
export function createFirestoreProfiles(db: Firestore): ProfileRepository {
  return {
    subscribe: (uid, callbacks) =>
      subscribeDoc(doc(db, 'users', uid), (snap) => parseProfile(snap.data()), callbacks),

    async save(uid, draft) {
      const result = validateProfile(draft);
      if (!result.ok) {
        const message = Object.values(result.errors).join(' ');
        throw new DataError('invalid-argument', message);
      }
      // merge: el documento tendrá más campos con el tiempo (skin, notificaciones…) y esto no los pisa.
      const ref = doc(db, 'users', uid);
      const commit = setDoc(
        ref,
        { ...result.value, updatedAt: serverTimestamp() },
        { merge: true },
      );
      const written = writeResult(result.value, commit);
      await localWriteApplied(ref);
      return written;
    },

    async setActiveGroup(uid, groupId) {
      if (!groupId) throw new DataError('invalid-argument', 'Falta el grupo.');
      const ref = doc(db, 'users', uid);
      const commit = setDoc(
        ref,
        { activeGroupId: groupId, updatedAt: serverTimestamp() },
        { merge: true },
      );
      const written = writeResult(undefined, commit);
      await localWriteApplied(ref);
      return written;
    },
  };
}
