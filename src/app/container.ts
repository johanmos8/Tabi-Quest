import type { Rates } from '@domain/money';
import {
  lazySubscribe,
  type Decision,
  type FeedEvent,
  type Group,
  type Member,
  type Profile,
  type Proposal,
  type Repositories,
  type SessionUser,
  type SubscribeCallbacks,
  type SubscribeFn,
  type Unsubscribe,
} from '@data/index';

/**
 * Contenedor de dependencias (T-007 · design §0: "Hilt → AppContainer"). La UI solo ve `Repositories`
 * (interfaces); qué proveedor hay detrás se decide aquí y en ningún otro lugar (NFR-06b).
 */
export type AppContainer = Repositories;

export type RepositoriesLoader = () => Promise<Repositories>;

/** Carga por defecto: el chunk de Firebase, solo cuando algo lo pide. */
const loadFirebase: RepositoriesLoader = () =>
  import('@adapters/firebase/repositories').then((m) => m.connectFirebase(import.meta.env));

/**
 * Crea el contenedor. Cada método delega en la implementación real cuando termina de cargar;
 * la carga ocurre una sola vez y la comparten todos los repositorios. Las suscripciones devuelven
 * `Unsubscribe` de inmediato; las escrituras esperan la carga y luego quedan en la caché local.
 */
export function createAppContainer(load: RepositoriesLoader = loadFirebase): AppContainer {
  let loaded: Promise<Repositories> | null = null;
  const repos = () => (loaded ??= load());

  function lazy<T>(
    pick: (r: Repositories) => SubscribeFn<T>,
    callbacks: SubscribeCallbacks<T>,
  ): Unsubscribe {
    return lazySubscribe(() => repos().then(pick), callbacks);
  }

  return {
    auth: {
      subscribe: (callbacks) =>
        lazy<SessionUser | null>((r) => (cb) => r.auth.subscribe(cb), callbacks),
      signInWithGoogle: async () => (await repos()).auth.signInWithGoogle(),
      sendEmailLink: async (email, continueUrl) =>
        (await repos()).auth.sendEmailLink(email, continueUrl),
      isEmailLink: async (url) => (await repos()).auth.isEmailLink(url),
      completeEmailLink: async (email, url) => (await repos()).auth.completeEmailLink(email, url),
      signOut: async () => (await repos()).auth.signOut(),
    },
    profiles: {
      subscribe: (uid, callbacks) =>
        lazy<Profile | null>((r) => (cb) => r.profiles.subscribe(uid, cb), callbacks),
      save: async (uid, draft) => (await repos()).profiles.save(uid, draft),
      setActiveGroup: async (uid, groupId) => (await repos()).profiles.setActiveGroup(uid, groupId),
    },
    rates: {
      subscribe: (callbacks) => lazy<Rates | null>((r) => (cb) => r.rates.subscribe(cb), callbacks),
    },
    groups: {
      create: async (input) => (await repos()).groups.create(input),
      join: async (code, input) => (await repos()).groups.join(code, input),
      regenerateInviteCode: async (groupId) => (await repos()).groups.regenerateInviteCode(groupId),
      subscribe: (groupId, callbacks) =>
        lazy<Group | null>((r) => (cb) => r.groups.subscribe(groupId, cb), callbacks),
      subscribeMembers: (groupId, callbacks) =>
        lazy<Member[]>((r) => (cb) => r.groups.subscribeMembers(groupId, cb), callbacks),
    },
    proposals: {
      subscribe: (groupId, callbacks) =>
        lazy<Proposal[]>((r) => (cb) => r.proposals.subscribe(groupId, cb), callbacks),
      create: async (groupId, authorId, draft) =>
        (await repos()).proposals.create(groupId, authorId, draft),
      update: async (groupId, proposalId, draft) =>
        (await repos()).proposals.update(groupId, proposalId, draft),
      softDelete: async (groupId, proposalId) =>
        (await repos()).proposals.softDelete(groupId, proposalId),
      vote: async (groupId, proposalId, uid, vote) =>
        (await repos()).proposals.vote(groupId, proposalId, uid, vote),
      settle: async (groupId, proposalId, status) =>
        (await repos()).proposals.settle(groupId, proposalId, status),
      setManualStatus: async (groupId, proposalId, uid, status) =>
        (await repos()).proposals.setManualStatus(groupId, proposalId, uid, status),
      loadSeed: async (groupId, uid, items) =>
        (await repos()).proposals.loadSeed(groupId, uid, items),
      removeSeed: async (groupId) => (await repos()).proposals.removeSeed(groupId),
    },
    decisions: {
      subscribe: (groupId, callbacks) =>
        lazy<Decision[]>((r) => (cb) => r.decisions.subscribe(groupId, cb), callbacks),
      create: async (groupId, authorId, draft) =>
        (await repos()).decisions.create(groupId, authorId, draft),
      vote: async (groupId, decisionId, uid, optionIds) =>
        (await repos()).decisions.vote(groupId, decisionId, uid, optionIds),
      closeEarly: async (groupId, decisionId) =>
        (await repos()).decisions.closeEarly(groupId, decisionId),
      resolveTie: async (groupId, decisionId, optionId) =>
        (await repos()).decisions.resolveTie(groupId, decisionId, optionId),
      recordClosed: async (groupId, decisionId, result) =>
        (await repos()).decisions.recordClosed(groupId, decisionId, result),
    },
    feed: {
      subscribe: (groupId, callbacks) =>
        lazy<FeedEvent[]>((r) => (cb) => r.feed.subscribe(groupId, cb), callbacks),
    },
  };
}
