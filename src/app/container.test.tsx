import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Rates } from '@domain/money';
import type { Repositories, SubscribeCallbacks } from '@data/index';
import { useAppContainer } from './appContainerContext';
import { AppContainerProvider } from './AppContainerProvider';
import { createAppContainer } from './container';

/** T-007: el contenedor carga la implementación una sola vez y la UI solo ve interfaces. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const rates: Rates = { jpyToCop: 27, jpyToUsd: 0.0066, fetchedAt: '2026-11-19T07:00:00Z' };

function fakeRepositories() {
  const unsubscribe = vi.fn();
  const written = (value: unknown) => Promise.resolve({ value, committed: Promise.resolve() });
  const emits =
    <T,>(value: T) =>
    (...args: unknown[]) => {
      (args.at(-1) as SubscribeCallbacks<T>).next(value);
      return unsubscribe;
    };
  const repos: Repositories = {
    rates: {
      subscribe: vi.fn((cb: SubscribeCallbacks<Rates | null>) => {
        cb.next(rates);
        return unsubscribe;
      }),
    },
    groups: {
      create: vi.fn(() => written({ groupId: 'g1', inviteCode: 'K7MPQ2' })),
      join: vi.fn(() => written({ groupId: 'g1', alreadyMember: false })),
      subscribe: vi.fn(emits(null)),
      subscribeMembers: vi.fn(emits([])),
    },
    proposals: {
      subscribe: vi.fn(emits([])),
      create: vi.fn(() => written({ id: 'p1' })),
      update: vi.fn(() => written(undefined)),
      softDelete: vi.fn(() => written(undefined)),
      vote: vi.fn(() => written(undefined)),
      settle: vi.fn(() => written(undefined)),
      setManualStatus: vi.fn(() => written(undefined)),
      loadSeed: vi.fn(() => written({ created: 1, restored: 0 })),
      removeSeed: vi.fn(() => written({ removed: 1 })),
    },
    decisions: {
      subscribe: vi.fn(emits([])),
      create: vi.fn(() => written({ id: 'd1' })),
      vote: vi.fn(() => written(undefined)),
      closeEarly: vi.fn(() => written(undefined)),
      resolveTie: vi.fn(() => written(undefined)),
      recordClosed: vi.fn(() => written(undefined)),
    },
    feed: {
      subscribe: vi.fn(emits([])),
    },
  } as unknown as Repositories;
  return { repos, unsubscribe };
}

describe('createAppContainer', () => {
  it('no carga nada hasta que un repositorio se usa', () => {
    const load = vi.fn(() => Promise.resolve(fakeRepositories().repos));
    createAppContainer(load);
    expect(load).not.toHaveBeenCalled();
  });

  it('carga una sola vez, delega la suscripción y la cancela', async () => {
    const { repos, unsubscribe } = fakeRepositories();
    const load = vi.fn(() => Promise.resolve(repos));
    const container = createAppContainer(load);

    const nextA = vi.fn();
    const nextB = vi.fn();
    const stopA = container.rates.subscribe({ next: nextA });
    container.rates.subscribe({ next: nextB });
    await flush();

    expect(load).toHaveBeenCalledOnce();
    expect(nextA).toHaveBeenCalledWith(rates);
    expect(nextB).toHaveBeenCalledWith(rates);
    stopA();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('delega grupos y propuestas (lecturas y escrituras) en la implementación cargada', async () => {
    const { repos } = fakeRepositories();
    const container = createAppContainer(() => Promise.resolve(repos));
    const draft = { title: 'Fushimi Inari', category: 'temple' };

    await expect(
      container.groups.create({
        name: 'Japón',
        creatorUid: 'ana',
        nickname: 'Ana',
        avatarId: 'a1',
      }),
    ).resolves.toMatchObject({ value: { groupId: 'g1' } });
    await expect(container.proposals.create('g1', 'ana', draft)).resolves.toMatchObject({
      value: { id: 'p1' },
    });
    await container.proposals.update('g1', 'p1', draft);
    await container.proposals.softDelete('g1', 'p1');
    await container.proposals.vote('g1', 'p1', 'ana', -1);
    const joinInput = { uid: 'beto', nickname: 'Beto', avatarId: 'a2' };
    await expect(container.groups.join('K7MPQ2', joinInput)).resolves.toMatchObject({
      value: { groupId: 'g1', alreadyMember: false },
    });
    expect(repos.proposals.vote).toHaveBeenCalledWith('g1', 'p1', 'ana', -1);
    expect(repos.groups.join).toHaveBeenCalledWith('K7MPQ2', joinInput);

    const decisionDraft = { question: '¿Fechas?', options: ['A', 'B'], multi: false, closesAt: 1 };
    await expect(container.decisions.create('g1', 'ana', decisionDraft)).resolves.toMatchObject({
      value: { id: 'd1' },
    });
    await container.decisions.vote('g1', 'd1', 'ana', ['o1']);
    expect(repos.decisions.vote).toHaveBeenCalledWith('g1', 'd1', 'ana', ['o1']);
    await container.decisions.closeEarly('g1', 'd1');
    await container.decisions.resolveTie('g1', 'd1', 'o2');
    expect(repos.decisions.closeEarly).toHaveBeenCalledWith('g1', 'd1');
    expect(repos.decisions.resolveTie).toHaveBeenCalledWith('g1', 'd1', 'o2');
    const closedResult = { status: 'tie' as const, resultOptionId: null };
    await container.decisions.recordClosed('g1', 'd1', closedResult);
    await container.proposals.settle('g1', 'p1', 'approved');
    await container.proposals.setManualStatus('g1', 'p1', 'ana', 'open');
    expect(repos.decisions.recordClosed).toHaveBeenCalledWith('g1', 'd1', closedResult);
    expect(repos.proposals.settle).toHaveBeenCalledWith('g1', 'p1', 'approved');
    expect(repos.proposals.setManualStatus).toHaveBeenCalledWith('g1', 'p1', 'ana', 'open');
    const items = [
      {
        id: 'd01-x',
        day: 1,
        cityId: 'tokyo',
        category: 'food',
        title: 'X',
        costJpy: null,
        note: null,
      },
    ];
    await expect(container.proposals.loadSeed('g1', 'ana', items)).resolves.toMatchObject({
      value: { created: 1 },
    });
    await expect(container.proposals.removeSeed('g1')).resolves.toMatchObject({
      value: { removed: 1 },
    });
    expect(repos.proposals.loadSeed).toHaveBeenCalledWith('g1', 'ana', items);

    const next = vi.fn();
    container.groups.subscribe('g1', { next });
    container.groups.subscribeMembers('g1', { next });
    container.proposals.subscribe('g1', { next });
    container.decisions.subscribe('g1', { next });
    container.feed.subscribe('g1', { next });
    await flush();

    expect(repos.proposals.update).toHaveBeenCalledWith('g1', 'p1', draft);
    expect(repos.proposals.softDelete).toHaveBeenCalledWith('g1', 'p1');
    expect(repos.groups.subscribe).toHaveBeenCalledWith('g1', expect.anything());
    expect(next.mock.calls).toEqual([[null], [[]], [[]], [[]], [[]]]);
  });

  it('si la carga falla, el error llega al suscriptor como DataError', async () => {
    const container = createAppContainer(() => Promise.reject(new Error('chunk no disponible')));
    const error = vi.fn();
    container.rates.subscribe({ next: vi.fn(), error });
    await flush();
    expect(error.mock.calls[0]![0]).toMatchObject({ name: 'DataError', code: 'unavailable' });
  });
});

describe('AppContainerProvider / useAppContainer', () => {
  it('entrega el contenedor a los hooks', () => {
    const container = createAppContainer(() => Promise.resolve(fakeRepositories().repos));
    const { result } = renderHook(() => useAppContainer(), {
      wrapper: ({ children }) => (
        <AppContainerProvider container={container}>{children}</AppContainerProvider>
      ),
    });
    expect(result.current).toBe(container);
  });

  it('falla con un mensaje claro sin proveedor', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Probe() {
      useAppContainer();
      return <p>nunca</p>;
    }
    expect(() => render(<Probe />)).toThrow('useAppContainer necesita <AppContainerProvider>');
    expect(screen.queryByText('nunca')).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
