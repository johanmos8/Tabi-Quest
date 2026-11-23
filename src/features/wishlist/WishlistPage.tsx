import { useParams } from 'react-router';
import type { Proposal } from '@data/index';
import { useGroup } from '@features/groups';
import { cityLabel } from '@domain/groups';
import { formatCop, formatJpy, fromJpy, type EffectiveRates } from '@domain/money';
import { PROPOSAL_CATEGORY_LABEL } from '@domain/proposalDraft';
import { Card, EmptyState, PageHeader } from '@ui/components';
import { useEffectiveRates, useProposals } from './useWishlistData';

/**
 * Wishlist (T-020): las propuestas del grupo en tiempo real, las más nuevas primero. Votar (T-022),
 * filtros y orden (T-024) llegan en sus tareas.
 */
export function WishlistPage() {
  const { gid = '' } = useParams();
  const state = useProposals(gid);
  const group = useGroup(gid);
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
          <p className="mb-3 text-sm text-muted">
            {state.proposals.length === 1 ? '1 propuesta' : `${state.proposals.length} propuestas`}
          </p>
          <ul aria-label="Propuestas" className="flex flex-col gap-2 pb-24">
            {newestFirst(state.proposals).map((p) => (
              <ProposalItem key={p.id} proposal={p} rates={rates} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function ProposalItem({ proposal, rates }: { proposal: Proposal; rates: EffectiveRates | null }) {
  const wants = Object.values(proposal.votes).filter((v) => v === 1).length;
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
      <p className="text-sm text-muted">{wants === 1 ? '1 quiere' : `${wants} quieren`}</p>
    </Card>
  );
}

function newestFirst(list: Proposal[]): Proposal[] {
  // Sin red, `createdAt` es null hasta que el servidor responde: las recién creadas van arriba.
  const time = (p: Proposal) => p.createdAt ?? Number.MAX_SAFE_INTEGER;
  return [...list].sort((a, b) => time(b) - time(a));
}
