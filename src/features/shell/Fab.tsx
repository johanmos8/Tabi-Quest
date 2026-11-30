import { Link, useMatch } from 'react-router';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { IconPlus } from '@ui/icons';

/** Acción principal de cada sección (design §9: "botón flotante contextual"). */
function useFabAction(): { label: string; to: string } | null {
  const wishlist = useMatch('/g/:gid/wishlist');
  const decisions = useMatch('/g/:gid/decisions');

  if (wishlist) return { label: 'Nueva propuesta', to: `${wishlist.pathname}/new` };
  if (decisions) return { label: 'Nueva decisión', to: `${decisions.pathname}/new` };
  return null;
}

export function Fab() {
  const action = useFabAction();
  if (!action) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md justify-end px-4">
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
    </div>
  );
}
