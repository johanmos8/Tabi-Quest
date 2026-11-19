import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOUCH_TARGET } from '@ui/cn';
import { axeViolations, renderAt } from '../../test/render';
import { STAGE1_TABS } from './tabs';

/** T-010: barra inferior de la Etapa 1, rutas /g/:gid/..., botón flotante contextual y axe sin violaciones. */
function nav() {
  return screen.getByRole('navigation', { name: 'Secciones' });
}

function tab(name: string) {
  return within(nav()).getByRole('link', { name });
}

describe('AppShell · navegación por tabs', () => {
  afterEach(() => vi.restoreAllMocks());

  it('muestra las 5 secciones en orden, con tamaño táctil', async () => {
    renderAt('/g/g1/home');
    const links = within(await screen.findByRole('navigation', { name: 'Secciones' })).getAllByRole(
      'link',
    );
    expect(links.map((l) => l.textContent)).toEqual([
      'Inicio',
      'Wishlist',
      'Itinerario',
      'Decisiones',
      'Más',
    ]);
    for (const link of links) {
      for (const cls of TOUCH_TARGET.split(' ')) expect(link).toHaveClass(cls);
    }
    expect(STAGE1_TABS).toHaveLength(5);
  });

  it('marca la sección actual y navega al tocar otra, conservando el grupo', async () => {
    const { router } = renderAt('/g/g1/home');
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(tab('Inicio')).toHaveAttribute('aria-current', 'page');

    for (const [name, path] of [
      ['Wishlist', '/g/g1/wishlist'],
      ['Itinerario', '/g/g1/itinerary'],
      ['Decisiones', '/g/g1/decisions'],
      ['Más', '/g/g1/more'],
      ['Inicio', '/g/g1/home'],
    ] as const) {
      act(() => {
        fireEvent.click(tab(name));
      });
      expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(path);
      expect(tab(name)).toHaveAttribute('aria-current', 'page');
    }
    expect(tab('Wishlist')).not.toHaveAttribute('aria-current');
  });

  it('/g/:gid lleva a Inicio', async () => {
    const { router } = renderAt('/g/g1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/g/g1/home');
  });

  it('una ruta desconocida muestra "Esta página no existe" con salida al inicio', async () => {
    renderAt('/g/g1/no-existe/de-verdad');
    expect(await screen.findByText('Esta página no existe')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
  });

  it('ofrece saltar al contenido', async () => {
    renderAt('/g/g1/home');
    expect(await screen.findByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
    expect(document.getElementById('contenido')?.tagName).toBe('MAIN');
  });
});

describe('AppShell · botón flotante contextual', () => {
  it('no aparece en Inicio, Itinerario ni Más', async () => {
    for (const path of ['/g/g1/home', '/g/g1/itinerary', '/g/g1/more']) {
      const { unmount } = renderAt(path);
      await screen.findByRole('navigation', { name: 'Secciones' });
      expect(screen.queryByRole('button', { name: /Nueva/ })).not.toBeInTheDocument();
      unmount();
    }
  });

  it('en Wishlist ofrece "Nueva propuesta" y abre su hoja', async () => {
    renderAt('/g/g1/wishlist');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva propuesta' }));
    const sheet = screen.getByRole('dialog', { name: 'Nueva propuesta' });
    expect(sheet).toHaveTextContent(/proponer lugares/);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Entendido' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('en Decisiones ofrece "Nueva decisión"', async () => {
    renderAt('/g/g1/decisions');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva decisión' }));
    expect(screen.getByRole('dialog', { name: 'Nueva decisión' })).toHaveTextContent(
      /fecha de cierre/,
    );
  });
});

describe('AppShell · aviso sin conexión', () => {
  afterEach(() => vi.restoreAllMocks());

  it('aparece dentro del marco cuando se pierde la red', async () => {
    renderAt('/g/g1/home');
    await screen.findByRole('navigation', { name: 'Secciones' });
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument();

    act(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/Sin conexión/)).toBeInTheDocument();
  });
});

describe('accesibilidad (axe)', () => {
  it('control: el helper sí detecta una violación conocida', async () => {
    const bad = document.createElement('div');
    bad.innerHTML = '<button></button><img src="/x.png">';
    document.body.append(bad);
    const violations = await axeViolations(bad);
    bad.remove();
    expect(violations.map((v) => v.split(':')[0])).toEqual(
      expect.arrayContaining(['button-name', 'image-alt']),
    );
  });

  for (const path of [
    '/',
    '/g/g1/home',
    '/g/g1/wishlist',
    '/g/g1/itinerary',
    '/g/g1/decisions',
    '/g/g1/more',
    '/no-existe',
  ]) {
    it(`${path} no tiene violaciones`, async () => {
      renderAt(path);
      await screen.findAllByRole('heading', { level: 1 }).catch(() => screen.findByRole('main'));
      expect(await axeViolations()).toEqual([]);
    });
  }

  it('la hoja abierta tampoco tiene violaciones', async () => {
    renderAt('/g/g1/wishlist');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva propuesta' }));
    screen.getByRole('dialog');
    expect(await axeViolations()).toEqual([]);
  });
});
