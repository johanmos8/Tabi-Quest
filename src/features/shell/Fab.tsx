import { useState } from 'react';
import { useMatch } from 'react-router';
import { Button, Sheet } from '@ui/components';
import { IconPlus } from '@ui/icons';

interface FabAction {
  label: string;
  sheetTitle: string;
  sheetText: string;
}

/**
 * Acción principal de cada sección (design §9: "botón flotante contextual").
 * Por ahora abre una hoja que explica qué llega; cada tarea de la sección la conecta.
 */
function useFabAction(): FabAction | null {
  const wishlist = useMatch('/g/:gid/wishlist');
  const decisions = useMatch('/g/:gid/decisions');

  if (wishlist) {
    return {
      label: 'Nueva propuesta',
      sheetTitle: 'Nueva propuesta',
      sheetText:
        'Pronto podrás proponer lugares, comida, actividades y compras desde aquí. El grupo las vota y las más queridas pasan al itinerario.',
    };
  }
  if (decisions) {
    return {
      label: 'Nueva decisión',
      sheetTitle: 'Nueva decisión',
      sheetText:
        'Pronto podrás plantear una pregunta al grupo, con opciones y fecha de cierre, por ejemplo "¿JR Pass o pases regionales?".',
    };
  }
  return null;
}

export function Fab() {
  const action = useFabAction();
  const [open, setOpen] = useState(false);
  if (!action) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md justify-end px-4">
      <Sheet
        title={action.sheetTitle}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button className="pointer-events-auto rounded-full px-5 shadow-lg">
            <IconPlus width={20} height={20} />
            {action.label}
          </Button>
        }
      >
        <p className="text-muted">{action.sheetText}</p>
        <Button block onClick={() => setOpen(false)}>
          Entendido
        </Button>
      </Sheet>
    </div>
  );
}
