import { vi } from 'vitest';
import { normalizeProposalDraft } from '@domain/proposalDraft';
import type { Rates } from '@domain/money';
import {
  DataError,
  type Proposal,
  type ProposalRepository,
  type RatesRepository,
  type SubscribeCallbacks,
} from '@data/index';

/** Propuesta completa a partir de unos pocos campos, para sembrar listas en tests. */
export function proposal(overrides: Partial<Proposal> & Pick<Proposal, 'id' | 'title'>): Proposal {
  return {
    category: 'place',
    cityId: 'tbd',
    costJpy: null,
    link: null,
    note: null,
    authorId: 'ana',
    votes: { ana: 1 },
    manualStatus: null,
    manualBy: null,
    manualAt: null,
    settledStatus: null,
    source: 'user',
    suggestedDay: null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

/**
 * Propuestas en memoria para tests de pantalla. `create` valida como el adaptador, agrega el voto del
 * autor y vuelve a emitir la lista.
 */
export function createFakeProposals(initial: Proposal[] = []) {
  const store = [...initial];
  const listeners = new Set<SubscribeCallbacks<Proposal[]>>();
  const emit = () => listeners.forEach((l) => l.next([...store]));

  const proposals = {
    subscribe: vi.fn<ProposalRepository['subscribe']>((_groupId, callbacks) => {
      listeners.add(callbacks);
      callbacks.next([...store]);
      return () => {
        listeners.delete(callbacks);
      };
    }),
    create: vi.fn<ProposalRepository['create']>((_groupId, authorId, draft) => {
      const result = normalizeProposalDraft(draft);
      if (!result.ok) return Promise.reject(new DataError('invalid-argument', 'inválida'));
      const id = `p${store.length + 1}`;
      store.push(
        proposal({ ...result.value, id, authorId, votes: { [authorId]: 1 }, createdAt: null }),
      );
      emit();
      return Promise.resolve({ value: { id }, committed: Promise.resolve() });
    }),
    vote: vi.fn<ProposalRepository['vote']>((_groupId, proposalId, uid, vote) => {
      const i = store.findIndex((p) => p.id === proposalId);
      if (i >= 0) store[i] = { ...store[i]!, votes: { ...store[i]!.votes, [uid]: vote } };
      emit();
      return Promise.resolve({ value: undefined, committed: Promise.resolve() });
    }),
  };
  return { proposals, store };
}

/** Tasas falsas: `null` (el job aún no corrió) o unas fijas. */
export function createFakeRates(value: Rates | null = null) {
  const rates = {
    subscribe: vi.fn<RatesRepository['subscribe']>((callbacks) => {
      callbacks.next(value);
      return () => undefined;
    }),
  };
  return { rates };
}

/** 1 yen = 27 pesos = 0,0067 dólares. */
export const RATES: Rates = { jpyToCop: 27, jpyToUsd: 0.0067, fetchedAt: '2026-11-20T07:00:00Z' };
