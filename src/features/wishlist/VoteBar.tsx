import { useAppContainer } from '@app/appContainerContext';
import type { Member, Proposal } from '@data/index';
import { isAvatarId } from '@domain/profile';
import { formatScore, tallyVotes, VOTE_OPTIONS, type Vote } from '@domain/proposals';
import { Avatar } from '@ui/avatars';
import { useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';

export const VOTE_FAILED_MESSAGE = 'No se pudo guardar tu voto. Vuelve a intentarlo.';

/**
 * Votar una propuesta (T-022 · PLAN-03.1–03.3): tres botones, el puntaje y quién votó qué con su
 * avatar. Cambiar el voto lo reemplaza (se escribe solo `votes.{uid}`). Sin red se guarda en el
 * teléfono y se ve al instante; sube al reconectar.
 */
export function VoteBar({
  groupId,
  proposal,
  members,
  uid,
}: {
  groupId: string;
  proposal: Proposal;
  members: readonly Member[];
  uid: string;
}) {
  const { proposals } = useAppContainer();
  const toast = useToast();
  const mine = Object.hasOwn(proposal.votes, uid) ? proposal.votes[uid] : undefined;
  const memberIds = members.map((m) => m.uid);
  const tally = tallyVotes(proposal.votes, memberIds);
  const count: Record<Vote, number> = { 1: tally.up, 0: tally.neutral, [-1]: tally.down };

  async function vote(value: Vote) {
    if (value === mine) return;
    try {
      const { committed } = await proposals.vote(groupId, proposal.id, uid, value);
      committed.catch(() => toast({ title: VOTE_FAILED_MESSAGE, tone: 'danger' }));
    } catch {
      toast({ title: VOTE_FAILED_MESSAGE, tone: 'danger' });
    }
  }

  const voters = (value: Vote) => members.filter((m) => proposal.votes[m.uid] === value);

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={`Tu voto para «${proposal.title}»`}
        className="grid grid-cols-3 gap-2"
      >
        {VOTE_OPTIONS.map(({ vote: value, label }) => {
          const pressed = mine === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              onClick={() => void vote(value)}
              className={cn(
                TOUCH_TARGET,
                'flex flex-col items-center justify-center rounded-control border px-1 text-sm leading-tight font-bold',
                pressed
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border bg-surface text-text',
              )}
            >
              {label}
              <span aria-hidden="true" className="text-xs font-normal">
                {count[value]}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-sm">
        <strong>Puntaje {formatScore(tally.score)}</strong>
        <span className="text-muted">
          {' '}
          · {tally.voters} de {members.length} votaron
        </span>
      </p>

      <ul aria-label="Quién votó qué" className="flex flex-col gap-1">
        {VOTE_OPTIONS.map(({ vote: value, label }) => {
          const who = voters(value);
          if (who.length === 0) return null;
          return (
            <li key={value} className="flex flex-wrap items-center gap-1 text-sm">
              <span className="w-full text-muted">{label}:</span>
              {who.map((m) => (
                <span
                  key={m.uid}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-2 pr-2"
                >
                  {isAvatarId(m.avatarId) ? (
                    <Avatar id={m.avatarId} size="sm" decorative />
                  ) : (
                    <span aria-hidden="true" className="size-8 rounded-full bg-surface-2" />
                  )}
                  <span className="font-bold">{m.nickname}</span>
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
