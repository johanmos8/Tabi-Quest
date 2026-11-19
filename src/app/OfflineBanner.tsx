import { useOnlineStatus } from './useOnlineStatus';

/** Aviso persistente sin conexión (base de OFF-01.4; los cambios pendientes llegan en T-147). */
export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      className="mx-4 mt-3 rounded-control border border-warning bg-surface px-3 py-2 text-sm font-bold text-warning"
    >
      Sin conexión — la app sigue funcionando con lo guardado.
    </div>
  );
}
