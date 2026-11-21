import { useId, useState } from 'react';
import { useOnlineStatus } from '@app/useOnlineStatus';
import { Button } from '@ui/components';
import { useSession } from './sessionContext';

/**
 * Cerrar sesión borra la caché del teléfono (design §4.2), y con ella las escrituras que aún no subieron.
 * Por eso solo se permite con conexión: así lo pendiente alcanza a sincronizarse antes.
 */
export function SignOutButton() {
  const { signOut } = useSession();
  const online = useOnlineStatus();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const hintId = useId();

  async function run() {
    setBusy(true);
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="danger"
        block
        onClick={() => void run()}
        disabled={!online || busy}
        aria-describedby={hintId}
      >
        {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </Button>
      <p id={hintId} className={failed ? 'text-sm font-bold text-danger' : 'text-sm text-muted'}>
        {failed
          ? 'No se pudo cerrar la sesión. Vuelve a intentarlo.'
          : online
            ? 'Borra de este teléfono los datos guardados del grupo.'
            : 'Conéctate para cerrar sesión: así no se pierden cambios sin subir.'}
      </p>
    </div>
  );
}
