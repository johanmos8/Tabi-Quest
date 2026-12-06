import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { OfflineBanner } from '@app/OfflineBanner';
import { SessionSplash, useSessionUser, type LoginState } from '@features/auth';
import {
  suggestNickname,
  validateProfile,
  type AvatarId,
  type ProfileErrors,
} from '@domain/profile';
import { AvatarPicker } from '@ui/avatars';
import { Button, Hanko, Input } from '@ui/components';
import { useMyProfile } from './useMyProfile';

/**
 * Prólogo (T-013 · ACC-03.3, design §6.0): apodo y avatar la primera vez que alguien entra. La mascota
 * guía se suma aquí en T-173. Guardar funciona sin red (queda en la caché y sube al reconectar).
 */
export function OnboardingPage() {
  const user = useSessionUser();
  const state = useMyProfile(user.uid);
  const location = useLocation();
  const from = (location.state as LoginState | null)?.from ?? '/';

  if (state.status === 'loading') return <SessionSplash />;
  if (state.status === 'ready' && state.profile) return <Navigate to={from} replace />;
  return (
    <OnboardingForm
      uid={user.uid}
      defaultNickname={suggestNickname(user.displayName, user.email)}
      from={from}
    />
  );
}

function OnboardingForm({
  uid,
  defaultNickname,
  from,
}: {
  uid: string;
  defaultNickname: string;
  from: string;
}) {
  const { profiles } = useAppContainer();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(defaultNickname);
  const [avatarId, setAvatarId] = useState<AvatarId | null>(null);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateProfile({ nickname, avatarId });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaveError(null);
    setBusy(true);
    try {
      // Basta con que quede en la caché local: sin red, sube al reconectar (design §5.1).
      await profiles.save(uid, result.value);
      void navigate(from, { replace: true });
    } catch {
      setSaveError('No se pudo guardar tu perfil. Vuelve a intentarlo.');
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <OfflineBanner />
      {/* pb-28: el botón puede quedar por encima de los avisos fijos de abajo (UpdatePrompt, toasts). */}
      <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-28">
        <div className="flex items-center gap-3">
          <Hanko char="序" size="lg" label="序, jo: prólogo" />
          <div>
            <p className="text-sm tracking-wide text-muted">Prólogo · Antes de partir</p>
            <h1 className="font-display text-2xl font-bold">Crea tu viajero</h1>
          </div>
        </div>
        <p className="text-muted">
          Así te verá el grupo en las propuestas, los votos y el ranking. Puedes cambiarlo después.
        </p>

        {saveError && (
          <p
            role="alert"
            className="rounded-control border border-danger p-3 text-sm font-bold text-danger"
          >
            {saveError}
          </p>
        )}

        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-6">
          <Input
            label="Apodo"
            name="nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            autoComplete="nickname"
            maxLength={40}
            hint="De 2 a 20 caracteres."
            {...(errors.nickname ? { error: errors.nickname } : {})}
          />
          <AvatarPicker
            legend="Elige tu avatar"
            value={avatarId}
            onChange={setAvatarId}
            {...(errors.avatarId ? { error: errors.avatarId } : {})}
          />
          <Button type="submit" block disabled={busy}>
            {busy ? 'Guardando…' : 'Empezar el viaje'}
          </Button>
        </form>
      </main>
    </div>
  );
}
