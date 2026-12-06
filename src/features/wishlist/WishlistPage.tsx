import { Link, useParams, useSearchParams } from 'react-router';
import { groupPath } from '@app/paths';
import type { Member, Proposal } from '@data/index';
import { useSessionUser } from '@features/auth';
import { useGroup } from '@features/groups';
import { cityLabel } from '@domain/groups';
import { formatCop, formatJpy, fromJpy, type EffectiveRates } from '@domain/money';
import { PROPOSAL_CATEGORY_LABEL } from '@domain/proposalDraft';
import { PROPOSAL_STATUS_LABEL, votingQueue, type ProposalStatus } from '@domain/proposals';
import { NO_FILTERS, wishlistView } from '@domain/wishlistView';
import { Button, Card, EmptyState, PageHeader } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { useSettleResults } from './useSettleResults';
import { useEffectiveRates, useProposals } from './useWishlistData';
import { ManualNote, OrganizerControls } from './OrganizerControls';
import { SeedExampleCard } from './SeedExampleCard';
import { SeedTag } from './SeedTag';
import { VoteBar } from './VoteBar';
import { WishlistFiltersPanel } from './WishlistFiltersPanel';
import { readWishlistParams, writeWishlistParams } from './wishlistParams';

/**
 * Wishlist (T-020, T-022, T-023, T-024, T-026): las propuestas del grupo en tiempo real con su estado,
 * botones para votar, la entrada a "Por votar", filtros combinables con orden (en la URL) y, para el
 * organizador, cargar o quitar el itinerario de ejemplo.
 */
export function WishlistPage() {
  const { gid = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const state = useProposals(gid);
  const group = useGroup(gid);
  useSettleResults(
    gid,
    state.status === 'ready' ? state.proposals : null,
    group.status === 'ready' ? group.group : null,
    group.status === 'ready' ? group.members : [],
  );
  const user = useSessionUser();
  const members = group.status === 'ready' ? group.members : [];
  const memberIds = members.map((m) => m.uid);
  const majority = group.status === 'ready' ? (group.group?.settings.majority ?? null) : null;
  const rates = useEffectiveRates(group.status === 'ready' ? group.group?.trip.planningRate : null);
  const { filters, sort } = readWishlistParams(params);
  const isOwner = group.status === 'ready' && !!group.group?.ownerIds.includes(user.uid);
  const hasSeeds = state.status === 'ready' && state.proposals.some((p) => p.source === 'seed');

  return (
    <>
      <PageHeader title="Wishlist" />
      {state.status === 'loading' && <p className="text-sm text-muted">Cargando propuestas…</p>}
      {state.status === 'error' && (
        <p role="alert" className="text-sm font-bold text-danger">
          No pudimos cargar las propuestas. Revisa la conexión y vuelve a intentarlo.
        </p>
      )}
      {/* Mientras se ofrece cargarlo, arriba; ya cargado, al final para no tapar la lista. */}
      {state.status === 'ready' && isOwner && !hasSeeds && (
        <SeedExampleCard groupId={gid} uid={user.uid} proposals={state.proposals} />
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
            count={votingQueue(state.proposals, user.uid, memberIds, majority).length}
          />
          <WishlistFiltersPanel
            filters={filters}
            sort={sort}
            members={members}
            onChange={(f, s) => setParams(writeWishlistParams(f, s), { replace: true })}
          />
          <List
            gid={gid}
            items={wishlistView({
              proposals: state.proposals,
              memberIds,
              majorityThreshold: majority,
              filters,
              sort,
            })}
            total={state.proposals.length}
            rates={rates}
            members={members}
            uid={user.uid}
            isOwner={isOwner}
            onClear={() => setParams(writeWishlistParams(NO_FILTERS, sort), { replace: true })}
          />
          {isOwner && hasSeeds && (
            <div className="mt-3">
              <SeedExampleCard groupId={gid} uid={user.uid} proposals={state.proposals} />
            </div>
          )}
          {/* Espacio para que el botón flotante no tape lo último. */}
          <div aria-hidden="true" className="h-24" />
        </>
      )}
    </>
  );
}

function List({
  gid,
  items,
  total,
  rates,
  members,
  uid,
  isOwner,
  onClear,
}: {
  gid: string;
  items: { proposal: Proposal; status: ProposalStatus | null }[];
  total: number;
  rates: EffectiveRates | null;
  members: readonly Member[];
  uid: string;
  isOwner: boolean;
  onClear: () => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Ninguna propuesta con estos filtros"
        description="Prueba con otra combinación o quita los filtros."
        action={
          <Button variant="secondary" onClick={onClear}>
            Quitar filtros
          </Button>
        }
      />
    );
  }
  const count = total === items.length ? `${total}` : `${items.length} de ${total}`;
  return (
    <>
      <p role="status" className="mb-3 text-sm text-muted">
        {total === 1 ? '1 propuesta' : `${count} propuestas`}
      </p>
      <ul aria-label="Propuestas" className="flex flex-col gap-2">
        {items.map(({ proposal, status }) => (
          <ProposalItem
            key={proposal.id}
            groupId={gid}
            proposal={proposal}
            status={status}
            rates={rates}
            members={members}
            uid={uid}
            isOwner={isOwner}
          />
        ))}
      </ul>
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
  status,
  rates,
  members,
  uid,
  isOwner,
}: {
  groupId: string;
  proposal: Proposal;
  status: ProposalStatus | null;
  rates: EffectiveRates | null;
  members: readonly Member[];
  uid: string;
  isOwner: boolean;
}) {
  return (
    <Card as="li" className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-bold">{proposal.title}</h2>
        {status && <StatusBadge status={status} />}
      </div>
      <p className="text-sm text-muted">
        {PROPOSAL_CATEGORY_LABEL[proposal.category]} · {cityLabel(proposal.cityId)}
      </p>
      <SeedTag proposal={proposal} />
      <ManualNote proposal={proposal} members={members} />
      {proposal.costJpy !== null && (
        // PLAN-05.3: yenes y, debajo, el equivalente en pesos.
        <p className="flex flex-col text-sm">
          <strong>{formatJpy(proposal.costJpy)}</strong>
          {rates && (
            <span className="text-muted">
              ≈ {formatCop(fromJpy(proposal.costJpy, 'COP', rates))}
            </span>
          )}
        </p>
      )}
      <div className="mt-2">
        <VoteBar groupId={groupId} proposal={proposal} members={members} uid={uid} />
      </div>
      {isOwner && <OrganizerControls groupId={groupId} proposal={proposal} uid={uid} />}
    </Card>
  );
}

const STATUS_STYLE: Readonly<Record<ProposalStatus, string>> = {
  open: 'border-border text-muted',
  approved: 'border-success text-success',
  discarded: 'border-danger text-danger',
  'no-consensus': 'border-warning text-warning',
};

function StatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full border bg-surface px-2 py-0.5 text-xs font-bold',
        STATUS_STYLE[status],
      )}
    >
      {PROPOSAL_STATUS_LABEL[status]}
    </span>
  );
}
