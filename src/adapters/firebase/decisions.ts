import {
  collection,
  doc,
  FieldPath,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { normalizeDecisionDraft } from '@domain/decisions';
import { feedEventId } from '@domain/feed';
import { DataError } from '@data/subscription';
import { parseDecision, type DecisionRepository } from '@data/decisions';
import {
  ESTIMATE,
  idempotentCommit,
  localWriteApplied,
  subscribeQuery,
  writeResult,
} from './subscribe';

/** `DecisionRepository` sobre Firestore (T-029, T-031, T-025). Límites repetidos en firestore.rules. */
export function createFirestoreDecisions(db: Firestore): DecisionRepository {
  const decisions = (groupId: string) => collection(db, 'groups', groupId, 'decisions');
  const feed = (groupId: string) => collection(db, 'groups', groupId, 'feed');

  return {
    subscribe(groupId, callbacks) {
      return subscribeQuery(
        decisions(groupId),
        (snap) => parseDecision(snap.id, snap.data(ESTIMATE)),
        callbacks,
      );
    },

    async create(groupId, authorId, draft) {
      const result = normalizeDecisionDraft(draft, Date.now());
      if (!result.ok) {
        throw new DataError('invalid-argument', Object.values(result.errors).join(' '));
      }
      const { closesAt, ...fields } = result.value;
      const ref = doc(decisions(groupId));
      const write = setDoc(ref, {
        ...fields,
        authorId,
        closesAt: Timestamp.fromMillis(closesAt),
        votes: {},
        closedAt: null,
        resultOptionId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created = writeResult({ id: ref.id }, write);
      await localWriteApplied(ref);
      return created;
    },

    async vote(groupId, decisionId, uid, optionIds) {
      // Lo básico aquí; que las opciones existan y que el voto simple tenga una sola lo validan la UI
      // (validateDecisionVote, con la decisión a mano) y las reglas.
      if (optionIds.length === 0 || new Set(optionIds).size !== optionIds.length) {
        throw new DataError('invalid-argument', 'Elige al menos una opción, sin repetir.');
      }
      const write = updateDoc(doc(decisions(groupId), decisionId), new FieldPath('votes', uid), [
        ...optionIds,
      ]);
      return writeResult(undefined, write);
    },

    async closeEarly(groupId, decisionId) {
      const write = updateDoc(doc(decisions(groupId), decisionId), { closedAt: serverTimestamp() });
      return writeResult(undefined, write);
    },

    async resolveTie(groupId, decisionId, optionId) {
      if (!/^o([1-9]|10)$/.test(optionId)) {
        throw new DataError('invalid-argument', 'Esa opción no existe.');
      }
      const write = updateDoc(doc(decisions(groupId), decisionId), { resultOptionId: optionId });
      return writeResult(undefined, write);
    },

    async recordClosed(groupId, decisionId, result) {
      if (result.status !== 'closed' && result.status !== 'tie') {
        throw new DataError(
          'invalid-argument',
          `Estado de cierre inválido: ${String(result.status)}`,
        );
      }
      const ref = doc(feed(groupId), feedEventId('decision-closed', decisionId));
      const write = setDoc(ref, {
        type: 'decision-closed',
        refId: decisionId,
        actorId: null,
        at: serverTimestamp(),
        data: { status: result.status, resultOptionId: result.resultOptionId },
      });
      // Si otro miembro lo registró primero, el servidor rechaza este y basta con que exista.
      const commit = idempotentCommit(write, async () => (await getDoc(ref)).exists());
      return writeResult(undefined, commit);
    },
  };
}
