import { useState } from 'react';
import { Link, useMatch } from 'react-router';
import { Button, Sheet } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { IconPlus } from '@ui/icons';

/** Lleva a la pantalla de la acción (`to`) o, si aún no existe, abre una hoja que explica qué llega. */
type FabAction =
  { label: string; to: string } | { label: string; sheetTitle: string; sheetText: string };

/**
 * Acción principal de cada sección (design §9: "botón flotante contextual").
 * Cada tarea de la sección la conecta a su pantalla (Wishlist → nueva propuesta, T-020).
 */
function useFabAction(): FabAction | null {
  const wishlist = useMatch('/g/:gid/wishlist');
  const decisions = useMatch('/g/:gid/decisions');

  if (wishlist) return { label: 'Nueva propuesta', to: `${wishlist.pathname}/new` };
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
      {'to' in action ? (
        <Link
          to={action.to}
          className={cn(
            TOUCH_TARGET,
            'pointer-events-auto inline-flex items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 font-bold text-on-primary shadow-lg',
          )}
        >
          <IconPlus width={20} height={20} />
          {action.label}
        </Link>
      ) : (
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
      )}
    </div>
  );
}
