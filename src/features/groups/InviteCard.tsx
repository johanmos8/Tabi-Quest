import { useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import { useOnlineStatus } from '@app/useOnlineStatus';
import type { Group, Member } from '@data/index';
import { useSessionUser } from '@features/auth';
import { inviteShareText } from '@domain/inviteCode';
import { isAvatarId } from '@domain/profile';
import { Avatar } from '@ui/avatars';
import { Button, Card, useToast } from '@ui/components';
import {
  COPY_FAILED_MESSAGE,
  inviteUrl,
  MESSAGE_COPIED,
  REGENERATE_FAILED_MESSAGE,
} from './invite';
import { useGroup } from './useGroup';

/**
 * "Grupo e invitación" (T-016 · ACC-02.1, ACC-02.5): link y código para compartir por WhatsApp con el
 * menú nativo del teléfono (o copiando), los miembros y, para el organizador, regenerar el código.
 */
export function InviteCard({ groupId }: { groupId: string }) {
  const state = useGroup(groupId);

  if (state.status === 'loading') {
    return (
      <Card as="section" aria-busy="true">
        <p className="text-sm text-muted">Cargando el grupo…</p>
      </Card>
    );
  }
  if (state.status === 'error' || !state.group) {
    const notMember = state.status === 'error' && state.error.code === 'permission-denied';
    return (
      <Card as="section">
        <p role="alert" className="text-sm font-bold text-danger">
          {notMember
            ? 'No eres parte de este grupo. Pide el link de invitación a quien lo organiza.'
            : 'No pudimos cargar el grupo. Revisa la conexión y vuelve a intentarlo.'}
        </p>
      </Card>
    );
  }
  return <InviteDetails group={state.group} members={state.members} />;
}

function InviteDetails({ group, members }: { group: Group; members: Member[] }) {
  const user = useSessionUser();
  const toast = useToast();
  const url = inviteUrl(group.inviteCode);
  const text = inviteShareText(group.name, url, group.inviteCode);
  const isOwner = group.ownerIds.includes(user.uid);
  const canShare = typeof navigator.share === 'function';

  async function copy(value: string, done: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: done, tone: 'success' });
    } catch {
      toast({ title: COPY_FAILED_MESSAGE, tone: 'warning' });
    }
  }

  async function share() {
    try {
      await navigator.share({ title: `Únete a «${group.name}»`, text });
    } catch (e) {
      // Cerrar el menú de compartir no es un error.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      await copy(text, MESSAGE_COPIED);
    }
  }

  return (
    <Card as="section" aria-labelledby="invitacion" className="flex flex-col gap-4">
      <div>
        <h2 id="invitacion" className="font-display text-lg font-bold">
          {group.name}
        </h2>
        <p className="text-sm text-muted">
          {members.length === 1 ? '1 viajero' : `${members.length} viajeros`} · hasta 12
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold">Código de invitación</p>
        <p className="font-display text-3xl font-bold tracking-widest">{group.inviteCode}</p>
        <p className="text-sm break-all text-muted">{url}</p>
      </div>

      <div className="flex flex-col gap-2">
        {canShare ? (
          <Button block onClick={() => void share()}>
            Compartir invitación
          </Button>
        ) : (
          <Button block onClick={() => void copy(text, MESSAGE_COPIED)}>
            Copiar mensaje para WhatsApp
          </Button>
        )}
        <Button block variant="secondary" onClick={() => void copy(url, 'Link copiado')}>
          Copiar link
        </Button>
      </div>

      <ul aria-label="Miembros" className="flex flex-col gap-2 border-t border-border pt-3">
        {members.map((m) => (
          <li key={m.uid} className="flex items-center gap-3">
            {isAvatarId(m.avatarId) ? (
              <Avatar id={m.avatarId} size="sm" decorative />
            ) : (
              <span aria-hidden="true" className="size-8 shrink-0 rounded-full bg-surface-2" />
            )}
            <span className="flex-1 font-bold">{m.nickname}</span>
            {m.role === 'owner' && <span className="text-sm text-muted">Organizador</span>}
          </li>
        ))}
      </ul>

      {isOwner && <Regenerate groupId={group.id} />}
    </Card>
  );
}

function Regenerate({ groupId }: { groupId: string }) {
  const { groups } = useAppContainer();
  const online = useOnlineStatus();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function regenerate() {
    setBusy(true);
    setError(null);
    try {
      const { inviteCode } = await groups.regenerateInviteCode(groupId);
      setConfirming(false);
      toast({
        title: `Código nuevo: ${inviteCode}`,
        description: 'El anterior ya no sirve.',
        tone: 'success',
      });
    } catch {
      setError(REGENERATE_FAILED_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
      {confirming ? (
        <>
          <p className="text-sm">
            El código y el link actuales dejarán de servir al instante. Quienes ya están en el grupo
            siguen igual.
          </p>
          <Button block variant="danger" disabled={busy} onClick={() => void regenerate()}>
            {busy ? 'Generando…' : 'Sí, generar uno nuevo'}
          </Button>
          <Button block variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </>
      ) : (
        <>
          <Button block variant="ghost" disabled={!online} onClick={() => setConfirming(true)}>
            Generar código nuevo
          </Button>
          <p className="text-sm text-muted">
            {online
              ? 'Úsalo si el link llegó a alguien que no es del viaje.'
              : 'Necesitas conexión para generar un código nuevo.'}
          </p>
        </>
      )}
    </div>
  );
}
