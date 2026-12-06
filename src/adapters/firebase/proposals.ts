import {
  collection,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { feedEventId, manualFeedEventId } from '@domain/feed';
import { normalizeProposalDraft, type ProposalDraft } from '@domain/proposalDraft';
import {
  planSeedLoad,
  planSeedRemoval,
  seedProposalId,
  type ExistingSeed,
} from '@domain/seedItinerary';
import { DataError } from '@data/subscription';
import { parseProposal, type ProposalRepository } from '@data/proposals';
import {
  ESTIMATE,
  idempotentCommit,
  localWriteApplied,
  subscribeQuery,
  toDataError,
  writeResult,
} from './subscribe';

function validFields(draft: ProposalDraft) {
  const result = normalizeProposalDraft(draft);
  if (!result.ok) {
    throw new DataError('invalid-argument', Object.values(result.errors).join(' '));
  }
  return result.value;
}

/** Un batch admite 500 escrituras; el ejemplo tiene ~48. */
const MAX_BATCH_WRITES = 450;

/** `ProposalRepository` sobre Firestore (T-019, T-022, T-025, T-026). Límites repetidos en firestore.rules. */
export function createFirestoreProposals(db: Firestore): ProposalRepository {
  const proposals = (groupId: string) => collection(db, 'groups', groupId, 'proposals');
  const feed = (groupId: string) => collection(db, 'groups', groupId, 'feed');

  /** Propuestas del ejemplo que ya existen en el grupo (visibles o eliminadas). */
  async function existingSeeds(groupId: string): Promise<ExistingSeed[]> {
    const snap = await getDocs(query(proposals(groupId), where('source', '==', 'seed')));
    return snap.docs.map((d) => ({ id: d.id, deleted: d.data().deletedAt != null }));
  }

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
      // La pantalla navega justo después (T-020): que ya esté en la caché (design §5.1).
      const written = writeResult({ id: ref.id }, write);
      await localWriteApplied(ref);
      return written;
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

    async settle(groupId, proposalId, status) {
      if (status !== 'approved' && status !== 'discarded') {
        throw new DataError('invalid-argument', `Resultado inválido: ${String(status)}`);
      }
      const ref = doc(proposals(groupId), proposalId);
      const type = status === 'approved' ? 'proposal-approved' : 'proposal-discarded';
      // Evento y resultado en un mismo batch: las reglas exigen que vayan juntos (design §4.1).
      const batch = writeBatch(db);
      batch.set(doc(feed(groupId), feedEventId(type, proposalId)), {
        type,
        refId: proposalId,
        actorId: null,
        at: serverTimestamp(),
        data: {},
      });
      batch.update(ref, { settledStatus: status });
      const commit = idempotentCommit(
        batch.commit(),
        async () => (await getDoc(ref)).data()?.settledStatus === status,
      );
      return writeResult(undefined, commit);
    },

    async setManualStatus(groupId, proposalId, uid, status) {
      if (status !== null && status !== 'open' && status !== 'approved' && status !== 'discarded') {
        throw new DataError('invalid-argument', `Estado inválido: ${String(status)}`);
      }
      const nonce = doc(feed(groupId)).id;
      const batch = writeBatch(db);
      batch.update(doc(proposals(groupId), proposalId), {
        manualStatus: status,
        manualBy: uid,
        manualAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(feed(groupId), manualFeedEventId(proposalId, nonce)), {
        type: 'proposal-manual',
        refId: proposalId,
        actorId: uid,
        at: serverTimestamp(),
        data: { manualStatus: status },
      });
      return writeResult(undefined, batch.commit());
    },

    async loadSeed(groupId, uid, items) {
      let plan;
      try {
        plan = planSeedLoad(items, await existingSeeds(groupId));
      } catch (error) {
        throw error instanceof Error && !('code' in error)
          ? new DataError('invalid-argument', error.message, { cause: error })
          : toDataError(error);
      }
      if (plan.create.length + plan.restore.length > MAX_BATCH_WRITES) {
        throw new DataError(
          'invalid-argument',
          'El ejemplo es demasiado grande para cargarlo de una vez.',
        );
      }

      const batch = writeBatch(db);
      for (const { id, fields, suggestedDay } of plan.create) {
        batch.set(doc(proposals(groupId), id), {
          ...fields,
          authorId: uid,
          votes: {}, // ITIN-08.2: el grupo las vota igual que las demás, sin el voto de quien las cargó
          manualStatus: null,
          settledStatus: null,
          source: 'seed',
          suggestedDay,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          deletedAt: null,
        });
      }
      for (const id of plan.restore) {
        batch.update(doc(proposals(groupId), id), {
          deletedAt: null,
          updatedAt: serverTimestamp(),
        });
      }

      // Si otro organizador cargó al mismo tiempo, este batch choca; basta con que todo esté visible.
      const wanted = new Set(items.map((i) => seedProposalId(i.id)));
      const commit = idempotentCommit(batch.commit(), async () => {
        const visible = (await existingSeeds(groupId)).filter((e) => !e.deleted).map((e) => e.id);
        return [...wanted].every((id) => visible.includes(id));
      });
      return writeResult({ created: plan.create.length, restored: plan.restore.length }, commit);
    },

    async removeSeed(groupId) {
      const ids = planSeedRemoval(
        await existingSeeds(groupId).catch((e: unknown) => {
          throw toDataError(e);
        }),
      );
      const batch = writeBatch(db);
      for (const id of ids) {
        batch.update(doc(proposals(groupId), id), {
          deletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return writeResult(
        { removed: ids.length },
        ids.length > 0 ? batch.commit() : Promise.resolve(),
      );
    },
  };
}
