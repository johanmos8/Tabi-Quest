import { vi } from 'vitest';
import { normalizeDecisionDraft } from '@domain/decisions';
import {
  DataError,
  type Decision,
  type DecisionRepository,
  type SubscribeCallbacks,
} from '@data/index';

/** Decisión completa (abierta por un día) a partir de unos pocos campos. */
export function decision(overrides: Partial<Decision> & Pick<Decision, 'id'>): Decision {
  return {
    authorId: 'ana',
    question: '¿Pase de tren?',
    description: null,
    options: { o1: 'JR Pass', o2: 'Regionales' },
    multi: false,
    kind: 'custom',
    votes: {},
    closesAt: Date.now() + 86_400_000,
    closedAt: null,
    resultOptionId: null,
    createdAt: 0,
    ...overrides,
  };
}

/** Decisiones en memoria para tests de pantalla; validan como el adaptador y reemiten la lista. */
export function createFakeDecisions(initial: Decision[] = []) {
  const store = [...initial];
  const listeners = new Set<SubscribeCallbacks<Decision[]>>();
  const emit = () => listeners.forEach((l) => l.next([...store]));
  const decisions = {
    subscribe: vi.fn<DecisionRepository['subscribe']>((_groupId, callbacks) => {
      listeners.add(callbacks);
      callbacks.next([...store]);
      return () => {
        listeners.delete(callbacks);
      };
    }),
    create: vi.fn<DecisionRepository['create']>((_groupId, authorId, draft) => {
      const result = normalizeDecisionDraft(draft, Date.now());
      if (!result.ok) return Promise.reject(new DataError('invalid-argument', 'inválida'));
      const id = `d${store.length + 1}`;
      store.push(decision({ ...result.value, id, authorId, createdAt: null }));
      emit();
      return Promise.resolve({ value: { id }, committed: Promise.resolve() });
    }),
    vote: vi.fn<DecisionRepository['vote']>((_groupId, decisionId, uid, optionIds) => {
      const i = store.findIndex((d) => d.id === decisionId);
      if (i >= 0) store[i] = { ...store[i]!, votes: { ...store[i]!.votes, [uid]: [...optionIds] } };
      emit();
      return Promise.resolve({ value: undefined, committed: Promise.resolve() });
    }),
  };
  return { decisions, store };
}
