import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { validateProfile } from '@domain/profile';
import { DataError } from '@data/subscription';
import { parseProfile, type ProfileRepository } from '@data/profile';
import { subscribeDoc, writeResult } from './subscribe';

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
      const commit = setDoc(
        doc(db, 'users', uid),
        { ...result.value, updatedAt: serverTimestamp() },
        { merge: true },
      );
      return writeResult(result.value, commit);
    },
  };
}
