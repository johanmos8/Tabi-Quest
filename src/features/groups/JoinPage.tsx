import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { OfflineBanner } from '@app/OfflineBanner';
import { groupPath } from '@app/paths';
import { RequireSession, SessionSplash, useSession, useSessionUser } from '@features/auth';
import { RequireProfile, useMyProfile } from '@features/profile';
import { isValidInviteCode, normalizeInviteCode } from '@domain/inviteCode';
import { Avatar } from '@ui/avatars';
import { Button, Hanko, Input, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { JOIN_OFFLINE_MESSAGE, joinErrorMessage } from './joinErrors';
import { clearPendingInvite, savePendingInvite } from './pendingInvite';

export const CODE_FORMAT_MESSAGE = 'Revisa el código: son 6 letras y números.';

/**
 * `/join/:code` y `/join` (T-015 · ACC-02.2–02.4). Sin sesión guarda el código y manda al login; al
 * volver (aunque sea en otra pestaña, vía la portada) se une sola, sin volver a pedir el código.
 */
export function JoinRoute() {
  const { code } = useParams();
  const { state } = useSession();

  useEffect(() => {
    if (code && state.status === 'signed-out') savePendingInvite(code);
  }, [code, state.status]);

  return (
    <RequireSession>
      <RequireProfile>
        <JoinPage {...(code ? { initialCode: code } : {})} />
      </RequireProfile>
    </RequireSession>
  );
}

/**
 * Unirse con link o código: entra como Miembro con el apodo y el avatar del perfil, y el grupo queda
 * como grupo activo. Necesita red (hay que consultar el código); espera la confirmación del servidor
 * para poder decir si el código cambió o el grupo está lleno.
 */
export function JoinPage({ initialCode }: { initialCode?: string }) {
  const user = useSessionUser();
  const profile = useMyProfile(user.uid);
  const { groups, profiles } = useAppContainer();
  const navigate = useNavigate();
  const toast = useToast();
  const [code, setCode] = useState(initialCode ? normalizeInviteCode(initialCode) : '');
  const [formatError, setFormatError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const me = profile.status === 'ready' ? profile.profile : null;

  async function join(raw: string) {
    if (!me) return;
    setError(null);
    setFormatError(null);
    setBusy(true);
    try {
      if (!navigator.onLine) throw new OfflineError();
      const { value, committed } = await groups.join(raw, {
        uid: user.uid,
        nickname: me.nickname,
        avatarId: me.avatarId,
      });
      await committed;
      // Después del miembro: las reglas exigen que ya exista para recordarlo como grupo activo.
      await profiles.setActiveGroup(user.uid, value.groupId);
      toast({
        title: value.alreadyMember ? 'Ya eras parte del grupo' : '¡Te uniste al grupo!',
        description: 'Ya estás en la travesía.',
        tone: 'success',
      });
      void navigate(groupPath(value.groupId, 'home'), { replace: true });
    } catch (e) {
      setError(e instanceof OfflineError ? JOIN_OFFLINE_MESSAGE : joinErrorMessage(e));
      setBusy(false);
    } finally {
      // Pase lo que pase, la portada no vuelve a mandar aquí: reintentar es desde esta pantalla.
      clearPendingInvite();
    }
  }

  // Con link, se une sola una vez (StrictMode monta dos veces).
  useEffect(() => {
    if (!me || !initialCode || started.current) return;
    started.current = true;
    void join(initialCode);
    // Solo al tener el perfil: el código del link no cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  if (!me) return <SessionSplash />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidInviteCode(code)) {
      setFormatError(CODE_FORMAT_MESSAGE);
      return;
    }
    void join(normalizeInviteCode(code));
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <OfflineBanner />
      <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-28">
        <div className="flex items-center gap-3">
          <Hanko char="旅" size="lg" label="旅, tabi: viaje" />
          <div>
            <p className="text-sm tracking-wide text-muted">Capítulo 0 · La preparación</p>
            <h1 className="font-display text-2xl font-bold">Únete al grupo del viaje</h1>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-control border border-danger p-3 text-sm font-bold text-danger"
          >
            {error}
          </p>
        )}

        {busy && (
          <p role="status" className="font-bold">
            Uniéndote al grupo…
          </p>
        )}

        <form noValidate onSubmit={submit} className="flex flex-col gap-6">
          <Input
            label="Código de invitación"
            name="inviteCode"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="K7MPQ2"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            className="font-bold tracking-widest uppercase"
            hint="Te lo pasa quien organiza el viaje. También puedes abrir el link que te mandaron."
            {...(formatError ? { error: formatError } : {})}
          />

          <div className="flex items-center gap-3">
            <Avatar id={me.avatarId} size="sm" decorative />
            <p className="text-sm">
              <span className="text-muted">Entras como</span> <strong>{me.nickname}</strong>.
            </p>
          </div>

          <Button type="submit" block disabled={busy}>
            {busy ? 'Uniéndote…' : 'Unirme al grupo'}
          </Button>
        </form>

        <Link
          to="/"
          className={cn(
            TOUCH_TARGET,
            'inline-flex items-center justify-center text-sm font-bold text-muted underline',
          )}
        >
          Volver
        </Link>
      </main>
    </div>
  );
}

class OfflineError extends Error {}
