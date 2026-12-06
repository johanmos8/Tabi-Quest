import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** NFR-15: el aviso de versión nueva ofrece recargar y nunca recarga solo. */
const state = vi.hoisted(() => ({
  needRefresh: false,
  offlineReady: false,
  setNeedRefresh: vi.fn(),
  setOfflineReady: vi.fn(),
  updateServiceWorker: vi.fn(() => Promise.resolve()),
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [state.needRefresh, state.setNeedRefresh],
    offlineReady: [state.offlineReady, state.setOfflineReady],
    updateServiceWorker: state.updateServiceWorker,
  }),
}));

const { OFFLINE_READY_MS, UpdatePrompt } = await import('./UpdatePrompt');

describe('UpdatePrompt', () => {
  beforeEach(() => {
    state.needRefresh = false;
    state.offlineReady = false;
    vi.clearAllMocks();
  });

  it('no muestra nada si no hay novedades', () => {
    const { container } = render(<UpdatePrompt />);
    expect(container).toBeEmptyDOMElement();
  });

  it('ofrece recargar cuando hay versión nueva, sin recargar sola', () => {
    state.needRefresh = true;
    render(<UpdatePrompt />);
    expect(screen.getByText('Hay una versión nueva de Tabi Quest.')).toBeInTheDocument();
    expect(state.updateServiceWorker).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(state.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('avisa que ya abre sin conexión y se puede cerrar', () => {
    state.offlineReady = true;
    render(<UpdatePrompt />);
    expect(screen.getByText('Listo: la app ya abre sin conexión.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recargar' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(state.setNeedRefresh).toHaveBeenCalledWith(false);
    expect(state.setOfflineReady).toHaveBeenCalledWith(false);
  });

  it('el aviso de "sin conexión" se oculta solo para no tapar botones', () => {
    vi.useFakeTimers();
    state.offlineReady = true;
    render(<UpdatePrompt />);
    vi.advanceTimersByTime(OFFLINE_READY_MS - 1);
    expect(state.setOfflineReady).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(state.setOfflineReady).toHaveBeenCalledWith(false);
    vi.useRealTimers();
  });

  it('el de versión nueva no se oculta solo', () => {
    vi.useFakeTimers();
    state.needRefresh = true;
    state.offlineReady = true;
    render(<UpdatePrompt />);
    vi.advanceTimersByTime(OFFLINE_READY_MS * 3);
    expect(state.setOfflineReady).not.toHaveBeenCalled();
    expect(state.setNeedRefresh).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
