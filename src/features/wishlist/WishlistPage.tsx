import { Link, useParams } from 'react-router';
import { groupPath } from '@app/paths';
import type { Member, Proposal } from '@data/index';
import { useSessionUser } from '@features/auth';
import { useGroup } from '@features/groups';
import { cityLabel } from '@domain/groups';
import { formatCop, formatJpy, fromJpy, type EffectiveRates } from '@domain/money';
import { PROPOSAL_CATEGORY_LABEL } from '@domain/proposalDraft';
import { votingQueue } from '@domain/proposals';
import { Card, EmptyState, PageHeader } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { useEffectiveRates, useProposals } from './useWishlistData';
import { VoteBar } from './VoteBar';

/**
 * Wishlist (T-020, T-022, T-023): las propuestas del grupo en tiempo real, las más nuevas primero, con
 * botones para votar y la entrada a "Por votar". Filtros y orden llegan en T-024.
 */
export function WishlistPage() {
  const { gid = '' } = useParams();
  const state = useProposals(gid);
  const group = useGroup(gid);
  const user = useSessionUser();
  const members = group.status === 'ready' ? group.members : [];
  const rates = useEffectiveRates(group.status === 'ready' ? group.group?.trip.planningRate : null);

  return (
    <>
      <PageHeader title="Wishlist" />
      {state.status === 'loading' && <p className="text-sm text-muted">Cargando propuestas…</p>}
      {state.status === 'error' && (
        <p role="alert" className="text-sm font-bold text-danger">
          No pudimos cargar las propuestas. Revisa la conexión y vuelve a intentarlo.
        </p>
      )}
      {state.status === 'ready' && state.proposals.length === 0 && (
        <EmptyState
          title="Propón el primer lugar"
          description="Toca «Nueva propuesta». Las propuestas del grupo aparecen aquí para votar Quiero, Me da igual o Paso."
        />
      )}
      {state.status === 'ready' && state.proposals.length > 0 && (
        <>
          <PendingLink
            gid={gid}
            count={
              votingQueue(
                state.proposals,
                user.uid,
                members.map((m) => m.uid),
                group.status === 'ready' ? group.group?.settings.majority : null,
              ).length
            }
          />
          <p className="mb-3 text-sm text-muted">
            {state.proposals.length === 1 ? '1 propuesta' : `${state.proposals.length} propuestas`}
          </p>
          <ul aria-label="Propuestas" className="flex flex-col gap-2 pb-24">
            {newestFirst(state.proposals).map((p) => (
              <ProposalItem
                key={p.id}
                groupId={gid}
                proposal={p}
                rates={rates}
                members={members}
                uid={user.uid}
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Entrada a "Por votar" (T-023) con cuántas te faltan; desaparece cuando estás al día. */
function PendingLink({ gid, count }: { gid: string; count: number }) {
  if (count === 0) return null;
  return (
    <Link
      to={`${groupPath(gid, 'wishlist')}/vote`}
      className={cn(
        TOUCH_TARGET,
        'mb-3 flex items-center justify-between rounded-control border border-primary bg-primary px-4 font-bold text-on-primary',
      )}
    >
      <span>Por votar</span>
      <span>{count === 1 ? 'Te falta 1' : `Te faltan ${count}`}</span>
    </Link>
  );
}

function ProposalItem({
  groupId,
  proposal,
  rates,
  members,
  uid,
}: {
  groupId: string;
  proposal: Proposal;
  rates: EffectiveRates | null;
  members: readonly Member[];
  uid: string;
}) {
  return (
    <Card as="li" className="flex flex-col gap-1">
      <h2 className="font-bold">{proposal.title}</h2>
      <p className="text-sm text-muted">
        {PROPOSAL_CATEGORY_LABEL[proposal.category]} · {cityLabel(proposal.cityId)}
      </p>
      {proposal.costJpy !== null && (
        <p className="text-sm">
          <strong>{formatJpy(proposal.costJpy)}</strong>
          {rates && (
            <span className="text-muted">
              {' '}
              ≈ {formatCop(fromJpy(proposal.costJpy, 'COP', rates))}
            </span>
          )}
        </p>
      )}
      <div className="mt-2">
        <VoteBar groupId={groupId} proposal={proposal} members={members} uid={uid} />
      </div>
    </Card>
  );
}

function newestFirst(list: Proposal[]): Proposal[] {
  // Sin red, `createdAt` es null hasta que el servidor responde: las recién creadas van arriba.
  const time = (p: Proposal) => p.createdAt ?? Number.MAX_SAFE_INTEGER;
  return [...list].sort((a, b) => time(b) - time(a));
}
