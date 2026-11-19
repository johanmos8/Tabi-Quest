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
  const repos: Repositories = {
    rates: {
      subscribe: vi.fn((cb: SubscribeCallbacks<Rates | null>) => {
        cb.next(rates);
        return unsubscribe;
      }),
    },
  };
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
