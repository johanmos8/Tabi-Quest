import { useCallback, useEffect, useMemo, useState } from 'react';
import { detectInstallPlatform, isStandaloneDisplay, type InstallPlatform } from './platform';

/** Evento de Chrome/Android para mostrar el aviso nativo de instalación. No está en los tipos del DOM. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const DISMISS_KEY = 'jq.installGuide.dismissedAt';
/** Tras "Ahora no", la guía vuelve a aparecer a las dos semanas: instalarla importa para push en iOS. */
export const DISMISS_DAYS = 14;

function readDismissed(now: number): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && now - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false; // modo privado o almacenamiento bloqueado: se muestra, que es lo seguro
  }
}

function currentStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return isStandaloneDisplay(
    typeof window.matchMedia === 'function' ? (q) => window.matchMedia(q) : undefined,
    nav.standalone,
  );
}

export interface InstallState {
  platform: InstallPlatform;
  standalone: boolean;
  /** Android con aviso nativo disponible. */
  canPrompt: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  dismissed: boolean;
  dismiss: () => void;
}

/** Estado de instalación de la PWA (T-034): plataforma, si ya está instalada y el aviso nativo. */
export function useInstallState(): InstallState {
  const platform = useMemo(
    () => detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints),
    [],
  );
  const [standalone, setStandalone] = useState(currentStandalone);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => readDismissed(Date.now()));

  useEffect(() => {
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const onDisplayChange = () => setStandalone(currentStandalone());
    const onBeforeInstall = (event: Event) => {
      event.preventDefault(); // la app muestra su propio botón "Instalar"
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setDeferred(null);
    };

    media?.addEventListener?.('change', onDisplayChange);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      media?.removeEventListener?.('change', onDisplayChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferred) return 'unavailable' as const;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null); // el evento solo sirve una vez
    return outcome;
  }, [deferred]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // sin almacenamiento: se oculta solo en esta sesión
    }
  }, []);

  return {
    platform,
    standalone,
    canPrompt: deferred !== null,
    promptInstall,
    dismissed,
    dismiss,
  };
}
