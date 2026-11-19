import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '../../test/render';
import { InstallGuide } from './InstallGuide';
import { UA } from '../../test/userAgents';
import { DISMISS_KEY, type BeforeInstallPromptEvent } from './useInstallState';

/** T-034 · NFR-01: guía de instalación con matchMedia, user agent y aviso nativo simulados. */
let standaloneMatches = false;
const mediaListeners = new Set<() => void>();

function setDevice(ua: string, touch = 5) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
  // jsdom no define maxTouchPoints: se define en la instancia y se borra en afterEach.
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
}

function setStandalone(value: boolean) {
  standaloneMatches = value;
  mediaListeners.forEach((l) => l());
}

function fakeInstallPrompt(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent;
  const prompt = vi.fn(() => Promise.resolve());
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  return { event, prompt };
}

const heading = () => screen.queryByRole('heading', { name: 'Instala Tabi Quest en tu teléfono' });

beforeEach(() => {
  standaloneMatches = false;
  mediaListeners.clear();
  localStorage.clear();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return query === '(display-mode: standalone)' && standaloneMatches;
      },
      media: query,
      addEventListener: (_: string, l: () => void) => mediaListeners.add(l),
      removeEventListener: (_: string, l: () => void) => mediaListeners.delete(l),
    })),
  );
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'maxTouchPoints');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('InstallGuide', () => {
  it('en iPhone con Safari muestra los pasos de Compartir → Añadir a pantalla de inicio', async () => {
    setDevice(UA.iphoneSafari);
    render(<InstallGuide />);
    expect(heading()).toBeInTheDocument();
    expect(screen.getByText(/los avisos solo llegan con la app instalada/)).toBeInTheDocument();

    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveTextContent('Paso 1: Toca Compartir en la barra de Safari.');
    expect(steps[1]).toHaveTextContent('Añadir a pantalla de inicio');
    expect(screen.queryByRole('button', { name: 'Instalar' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('en iPhone con Chrome explica dónde está Compartir', () => {
    setDevice(UA.iphoneChrome);
    render(<InstallGuide />);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(
      'en Chrome está arriba a la derecha',
    );
  });

  it('en Android sin aviso nativo muestra los pasos del menú de Chrome', () => {
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[1]).toHaveTextContent('Instalar app');
  });

  it('en Android con aviso nativo ofrece "Instalar" y lo lanza', async () => {
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    const { event, prompt } = fakeInstallPrompt('accepted');
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Instalar' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
    // El evento solo sirve una vez: vuelve a los pasos manuales.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull());
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('si rechaza el aviso nativo, vuelve a los pasos manuales', async () => {
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    act(() => {
      window.dispatchEvent(fakeInstallPrompt('dismissed').event);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Instalar' }));
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
  });

  it('no aparece si la app ya está instalada', () => {
    setDevice(UA.iphoneSafari);
    standaloneMatches = true;
    render(<InstallGuide />);
    expect(heading()).toBeNull();
  });

  it('desaparece al instalarse mientras está abierta', () => {
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    expect(heading()).toBeInTheDocument();
    act(() => setStandalone(true));
    expect(heading()).toBeNull();
  });

  it('desaparece con el evento appinstalled', () => {
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(heading()).toBeNull();
  });

  it('no aparece en escritorio', () => {
    setDevice(UA.windowsChrome, 0);
    render(<InstallGuide />);
    expect(heading()).toBeNull();
  });

  it('"Ahora no" la oculta y lo recuerda durante 14 días', () => {
    setDevice(UA.iphoneSafari);
    const { unmount } = render(<InstallGuide />);
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(heading()).toBeNull();
    expect(Number(localStorage.getItem(DISMISS_KEY))).toBeGreaterThan(0);
    unmount();

    render(<InstallGuide />);
    expect(heading()).toBeNull();
  });

  it('vuelve a aparecer después de 14 días', () => {
    setDevice(UA.iphoneSafari);
    localStorage.setItem(DISMISS_KEY, String(Date.now() - 15 * 24 * 60 * 60 * 1000));
    render(<InstallGuide />);
    expect(heading()).toBeInTheDocument();
  });

  it('si el almacenamiento está bloqueado, se muestra y "Ahora no" igual la oculta', () => {
    setDevice(UA.iphoneSafari);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    render(<InstallGuide />);
    expect(heading()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(heading()).toBeNull();
  });

  it('sin matchMedia (navegadores viejos) no falla', () => {
    vi.stubGlobal('matchMedia', undefined);
    setDevice(UA.androidChrome);
    render(<InstallGuide />);
    expect(heading()).toBeInTheDocument();
  });
});
