import { Link } from 'react-router';
import type { SessionUser } from '@data/index';
import { SignOutButton, useSession } from '@features/auth';
import { useMyProfile } from '@features/profile';
import { Avatar } from '@ui/avatars';
import { Card, Hanko } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { InstallGuide } from '@features/install/InstallGuide';
import { OfflineBanner } from './OfflineBanner';
import { groupPath, PREVIEW_GROUP_ID } from './paths';

const linkButton = cn(
  TOUCH_TARGET,
  'inline-flex items-center justify-center rounded-control border border-primary bg-primary px-4 font-bold text-on-primary',
);

/**
 * Portada provisional (T-002/T-005/T-009/T-012/T-013). Sin sesión lleva al login; sin perfil, al Prólogo;
 * con perfil, a la vista previa de la navegación con un grupo de ejemplo, hasta que existan "crear grupo"
 * (T-014) y "unirse" (T-015).
 */
export function Welcome() {
  const { state } = useSession();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <OfflineBanner />

      <main className="flex flex-1 flex-col justify-center gap-6 px-4 py-10">
        <div className="flex items-center gap-4">
          <img src="/icons/favicon.svg" alt="" width={64} height={64} className="rounded-card" />
          <Hanko char="旅" size="lg" label="旅, tabi: viaje" />
        </div>
        <div>
          <p className="text-sm tracking-wide text-muted">Capítulo 0 · La preparación</p>
          <h1 className="mt-1 font-display text-3xl font-bold">Tabi Quest</h1>
          <p className="mt-2 text-muted">
            <span lang="ja">旅</span> (tabi) es «viaje» en japonés. Planeen juntos el viaje a Japón
            y vívanlo como un juego.
          </p>
        </div>

        <Card as="section">
          <h2 className="font-display text-lg font-bold">
            Estamos construyendo la primera versión
          </h2>
          <p className="mt-1 text-sm text-muted">
            Muy pronto podrán entrar con el link del grupo, proponer lugares y votar el itinerario.
          </p>
        </Card>

        <InstallGuide />

        {state.status === 'signed-out' && (
          <Link to="/login" className={linkButton}>
            Entrar
          </Link>
        )}
        {state.status === 'signed-in' && <SignedIn user={state.user} />}
      </main>
    </div>
  );
}

function SignedIn({ user }: { user: SessionUser }) {
  const profile = useMyProfile(user.uid);
  const account = user.email ?? user.displayName ?? 'invitado';
  return (
    <div className="flex flex-col gap-3">
      {profile.status === 'ready' && profile.profile ? (
        <div className="flex items-center gap-3">
          <Avatar id={profile.profile.avatarId} />
          <div>
            <p className="font-bold">{profile.profile.nickname}</p>
            <p className="text-sm text-muted">{account}</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Entraste como <strong className="text-text">{account}</strong>.
        </p>
      )}
      {profile.status === 'ready' && !profile.profile ? (
        <Link to="/onboarding" className={linkButton}>
          Crea tu viajero
        </Link>
      ) : (
        <Link to={groupPath(PREVIEW_GROUP_ID, 'home')} className={linkButton}>
          Ver la vista previa
        </Link>
      )}
      <SignOutButton />
    </div>
  );
}
