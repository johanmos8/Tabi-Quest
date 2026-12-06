import { Link, Navigate } from 'react-router';
import type { SessionUser } from '@data/index';
import { SignOutButton, useSession } from '@features/auth';
import { readPendingInvite } from '@features/groups';
import { useMyProfile } from '@features/profile';
import { Avatar } from '@ui/avatars';
import { Card, Hanko } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { InstallGuide } from '@features/install/InstallGuide';
import { OfflineBanner } from './OfflineBanner';
import { groupPath } from './paths';

const linkButton = cn(
  TOUCH_TARGET,
  'inline-flex items-center justify-center rounded-control border border-primary bg-primary px-4 font-bold text-on-primary',
);

/**
 * Portada (T-002/T-005/T-009/T-012/T-013/T-014/T-015). Sin sesión lleva al login; sin perfil, al
 * Prólogo; con un link de invitación pendiente, a unirse; sin grupo, a crearlo o a unirse con código;
 * con grupo, entra directo en él.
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
  const me = profile.status === 'ready' ? profile.profile : null;

  // T-015: el login por correo vuelve sin el estado de navegación; el link pendiente se retoma aquí
  // (sin viajero, `/join` pasa antes por el Prólogo y vuelve).
  const pendingInvite = profile.status === 'ready' ? readPendingInvite() : null;
  if (pendingInvite) return <Navigate to={`/join/${pendingInvite}`} replace />;
  // T-014: con grupo, la app abre directo en él (también la PWA instalada, que arranca en "/").
  if (me?.activeGroupId) return <Navigate to={groupPath(me.activeGroupId, 'home')} replace />;

  return (
    <div className="flex flex-col gap-3">
      {me ? (
        <div className="flex items-center gap-3">
          <Avatar id={me.avatarId} />
          <div>
            <p className="font-bold">{me.nickname}</p>
            <p className="text-sm text-muted">{account}</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Entraste como <strong className="text-text">{account}</strong>.
        </p>
      )}
      {profile.status === 'ready' && !me && (
        <Link to="/onboarding" className={linkButton}>
          Crea tu viajero
        </Link>
      )}
      {me && (
        <>
          <Link to="/new-group" className={linkButton}>
            Crear el grupo del viaje
          </Link>
          <Link
            to="/join"
            className={cn(
              TOUCH_TARGET,
              'inline-flex items-center justify-center rounded-control border border-border bg-surface px-4 font-bold text-text',
            )}
          >
            Tengo un código de invitación
          </Link>
        </>
      )}
      <SignOutButton />
    </div>
  );
}
