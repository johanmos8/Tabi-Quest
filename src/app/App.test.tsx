import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/render';
import { App } from './App';

function setOnline(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

describe('App · portada provisional', () => {
  afterEach(() => vi.restoreAllMocks());

  it('monta el router del navegador y muestra el nombre de la app en español', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tabi Quest' }),
    ).toBeInTheDocument();
  });

  it('enlaza a la vista previa de la navegación', async () => {
    renderAt('/');
    expect(await screen.findByRole('link', { name: 'Ver la vista previa' })).toHaveAttribute(
      'href',
      '/g/vista-previa/home',
    );
  });

  it('muestra y oculta el aviso "Sin conexión" según la red', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Tabi Quest' });
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument();

    act(() => setOnline(false));
    expect(screen.getByText(/Sin conexión/)).toBeInTheDocument();

    act(() => setOnline(true));
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument();
  });
});
