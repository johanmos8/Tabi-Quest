import {
  collection,
  doc,
  FieldPath,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { normalizeProposalDraft, type ProposalDraft } from '@domain/proposalDraft';
import { DataError } from '@data/subscription';
import { parseProposal, type ProposalRepository } from '@data/proposals';
import { ESTIMATE, subscribeQuery, writeResult } from './subscribe';

function validFields(draft: ProposalDraft) {
  const result = normalizeProposalDraft(draft);
  if (!result.ok) {
    throw new DataError('invalid-argument', Object.values(result.errors).join(' '));
  }
  return result.value;
}

/** `ProposalRepository` sobre Firestore (T-019). Los mismos límites se repiten en firestore.rules. */
export function createFirestoreProposals(db: Firestore): ProposalRepository {
  const proposals = (groupId: string) => collection(db, 'groups', groupId, 'proposals');

  return {
    subscribe(groupId, callbacks) {
      return subscribeQuery(
        query(proposals(groupId), where('deletedAt', '==', null)),
        (snap) => parseProposal(snap.id, snap.data(ESTIMATE)),
        callbacks,
      );
    },

    async create(groupId, authorId, draft) {
      const fields = validFields(draft);
      const ref = doc(proposals(groupId));
      const write = setDoc(ref, {
        ...fields,
        authorId,
        votes: { [authorId]: 1 }, // PLAN-03.5: el autor vota "Quiero" automáticamente
        manualStatus: null,
        settledStatus: null,
        source: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        deletedAt: null,
      });
      return writeResult({ id: ref.id }, write);
    },

    async update(groupId, proposalId, draft) {
      const fields = validFields(draft);
      const write = updateDoc(doc(proposals(groupId), proposalId), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      return writeResult(undefined, write);
    },

    async vote(groupId, proposalId, uid, vote) {
      if (vote !== 1 && vote !== 0 && vote !== -1) {
        throw new DataError('invalid-argument', `Voto inválido: ${String(vote)}`);
      }
      // FieldPath y no el texto `votes.${uid}`: un id con caracteres raros nunca se lee como ruta.
      const write = updateDoc(
        doc(proposals(groupId), proposalId),
        new FieldPath('votes', uid),
        vote,
      );
      return writeResult(undefined, write);
    },

    async softDelete(groupId, proposalId) {
      const write = updateDoc(doc(proposals(groupId), proposalId), {
        deletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return writeResult(undefined, write);
    },
  };
}
