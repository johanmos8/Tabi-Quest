import { NavLink, useParams } from 'react-router';
import { groupPath } from '@app/paths';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { STAGE1_TABS } from './tabs';

/** Barra inferior de la Etapa 1 · Capítulo 0 (design §9). */
export function BottomNav() {
  const { gid = '' } = useParams();

  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <ul className="mx-auto flex max-w-md">
        {STAGE1_TABS.map(({ section, label, Icon }) => (
          <li key={section} className="flex-1">
            <NavLink
              to={groupPath(gid, section)}
              className={({ isActive }) =>
                cn(
                  TOUCH_TARGET,
                  'flex h-full flex-col items-center justify-center gap-0.5 py-1.5 text-xs',
                  isActive ? 'font-bold text-accent' : 'text-muted',
                )
              }
            >
              <Icon width={22} height={22} />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
