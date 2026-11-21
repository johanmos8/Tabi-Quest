import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@ui/components';

/**
 * NFR-15: cuando hay una versión nueva, se ofrece recargar; nunca se recarga sola.
 * offlineReady avisa una sola vez que la app ya abre sin conexión (OFF-01.1) y se oculta solo: es
 * informativo y, fijo abajo, tapaba el botón principal de pantallas como el Prólogo en un iPhone.
 */
export const OFFLINE_READY_MS = 6000;

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const timer = setTimeout(() => setOfflineReady(false), OFFLINE_READY_MS);
    return () => clearTimeout(timer);
  }, [offlineReady, needRefresh, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-lg"
    >
      <p className="flex-1 text-sm">
        {needRefresh
          ? 'Hay una versión nueva de Tabi Quest.'
          : 'Listo: la app ya abre sin conexión.'}
      </p>
      {needRefresh && <Button onClick={() => void updateServiceWorker(true)}>Recargar</Button>}
      <Button
        variant="ghost"
        aria-label="Cerrar aviso"
        className="px-3 text-muted"
        onClick={() => {
          setNeedRefresh(false);
          setOfflineReady(false);
        }}
      >
        ✕
      </Button>
    </div>
  );
}
