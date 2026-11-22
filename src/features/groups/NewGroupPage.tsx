import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { OfflineBanner } from '@app/OfflineBanner';
import { groupPath } from '@app/paths';
import { DataError } from '@data/index';
import { SessionSplash, useSessionUser } from '@features/auth';
import { useMyProfile } from '@features/profile';
import { CITIES, DEFAULT_TRIP_DAYS, GROUP_NAME_MAX, validateGroupName } from '@domain/groups';
import { Avatar } from '@ui/avatars';
import { Button, Card, Hanko, Input, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';

/**
 * Crear el grupo del viaje (T-014 · ACC-01): solo pide el nombre. Quien lo crea queda como organizador
 * con el apodo y el avatar de su perfil; el viaje nace con 15 días, las ciudades candidatas y yenes.
 * Funciona sin red: el grupo queda en la caché y sube al reconectar (ids generados en el cliente).
 */
export function NewGroupPage() {
  const user = useSessionUser();
  const profile = useMyProfile(user.uid);
  const { groups, profiles } = useAppContainer();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // RequireProfile garantiza el perfil; mientras llega la primera emisión, la pantalla de carga.
  if (profile.status !== 'ready' || !profile.profile) return <SessionSplash />;
  const me = profile.profile;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const checked = validateGroupName(name);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError(null);
    setSaveError(null);
    setBusy(true);
    try {
      const { value } = await groups.create({
        name: checked.value,
        creatorUid: user.uid,
        nickname: me.nickname,
        avatarId: me.avatarId,
      });
      // Después del grupo (mismo orden de escrituras): las reglas exigen que el miembro ya exista.
      await profiles.setActiveGroup(user.uid, value.groupId);
      toast({
        title: `Creaste «${checked.value}»`,
        description: `Código de invitación: ${value.inviteCode}`,
        tone: 'success',
      });
      void navigate(groupPath(value.groupId, 'home'), { replace: true });
    } catch (e) {
      setSaveError(
        e instanceof DataError && e.code === 'invalid-argument'
          ? e.message
          : 'No se pudo crear el grupo. Vuelve a intentarlo.',
      );
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <OfflineBanner />
      <main className="flex flex-1 flex-col gap-6 px-4 pt-10 pb-28">
        <div className="flex items-center gap-3">
          <Hanko char="旅" size="lg" label="旅, tabi: viaje" />
          <div>
            <p className="text-sm tracking-wide text-muted">Capítulo 0 · La preparación</p>
            <h1 className="font-display text-2xl font-bold">Crea el grupo del viaje</h1>
          </div>
        </div>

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
            label="Nombre del grupo"
            name="groupName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Japón 2027"
            maxLength={GROUP_NAME_MAX * 2}
            hint={`Hasta ${GROUP_NAME_MAX} caracteres. Lo verán todos los del grupo.`}
            {...(error ? { error } : {})}
          />

          <Card as="section" aria-labelledby="viaje" className="flex flex-col gap-3">
            <h2 id="viaje" className="font-bold">
              El viaje empieza así
            </h2>
            <ul className="flex flex-col gap-1 text-sm text-muted">
              <li>
                <strong className="text-text">{DEFAULT_TRIP_DAYS} días</strong>, con fechas por
                decidir entre todos.
              </li>
              <li>
                Ciudades candidatas:{' '}
                <strong className="text-text">{CITIES.map((c) => c.label).join(', ')}</strong>.
              </li>
              <li>
                Montos en <strong className="text-text">yenes</strong>, con pesos y dólares de
                referencia.
              </li>
            </ul>
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <Avatar id={me.avatarId} size="sm" decorative />
              <p className="text-sm">
                <strong>{me.nickname}</strong>{' '}
                <span className="text-muted">entra como organizador.</span>
              </p>
            </div>
          </Card>

          <Button type="submit" block disabled={busy}>
            {busy ? 'Creando…' : 'Crear el grupo'}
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
