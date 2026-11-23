import { useRef, useState, type PointerEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { groupPath } from '@app/paths';
import type { Proposal } from '@data/index';
import { useSessionUser } from '@features/auth';
import { useGroup } from '@features/groups';
import { cityLabel } from '@domain/groups';
import { formatCop, formatJpy, fromJpy } from '@domain/money';
import { PROPOSAL_CATEGORY_LABEL } from '@domain/proposalDraft';
import { VOTE_OPTIONS, votingQueue, type Vote } from '@domain/proposals';
import { Card, EmptyState, Hanko, PageHeader, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { SeedTag } from './SeedTag';
import { useSettleResults } from './useSettleResults';
import { useEffectiveRates, useProposals } from './useWishlistData';
import { VOTE_FAILED_MESSAGE } from './messages';

/** Distancia mínima del gesto para que cuente como voto (px). */
const SWIPE_PX = 80;

/**
 * "Por votar" (T-023 · PLAN-03.4): una propuesta por pantalla, solo las abiertas que aún no votaste,
 * con botones grandes. Opcional: deslizar a la derecha es Quiero y a la izquierda, Paso. Al votar pasa
 * a la siguiente sin esperar al servidor (sin red también).
 */
export function VoteQueuePage() {
  const { gid = '' } = useParams();
  const user = useSessionUser();
  const state = useProposals(gid);
  const group = useGroup(gid);
  useSettleResults(
    gid,
    state.status === 'ready' ? state.proposals : null,
    group.status === 'ready' ? group.group : null,
    group.status === 'ready' ? group.members : [],
  );
  const rates = useEffectiveRates(group.status === 'ready' ? group.group?.trip.planningRate : null);
  const { proposals } = useAppContainer();
  const toast = useToast();
  // Las que ya votaste en esta pantalla salen de la cola al instante, antes de que llegue el cambio.
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());

  if (state.status === 'loading' || group.status === 'loading') {
    return (
      <>
        <PageHeader title="Por votar" />
        <p className="text-sm text-muted">Cargando propuestas…</p>
      </>
    );
  }
  if (state.status === 'error' || group.status === 'error') {
    return (
      <>
        <PageHeader title="Por votar" />
        <p role="alert" className="text-sm font-bold text-danger">
          No pudimos cargar las propuestas. Revisa la conexión y vuelve a intentarlo.
        </p>
      </>
    );
  }

  const memberIds = group.members.map((m) => m.uid);
  const queue = votingQueue(
    state.proposals,
    user.uid,
    memberIds,
    group.group?.settings.majority,
  ).filter((p) => !done.has(p.id));
  const current = queue[0];

  async function vote(proposal: Proposal, value: Vote) {
    setDone((prev) => new Set(prev).add(proposal.id));
    try {
      const { committed } = await proposals.vote(gid, proposal.id, user.uid, value);
      committed.catch(() => toast({ title: VOTE_FAILED_MESSAGE, tone: 'danger' }));
    } catch {
      toast({ title: VOTE_FAILED_MESSAGE, tone: 'danger' });
      // Vuelve a la cola para poder reintentar.
      setDone((prev) => {
        const next = new Set(prev);
        next.delete(proposal.id);
        return next;
      });
    }
  }

  return (
    <>
      <PageHeader title="Por votar" />
      {current ? (
        <>
          <p role="status" className="mb-3 text-sm font-bold text-muted">
            {queue.length === 1 ? 'Falta 1' : `Faltan ${queue.length}`}
          </p>
          <QueueCard
            key={current.id}
            proposal={current}
            onVote={(value) => void vote(current, value)}
            {...(rates ? { copRate: rates } : {})}
          />
        </>
      ) : (
        <EmptyState
          illustration={<Hanko char="済" size="lg" label="済, sumi: listo" />}
          title="¡Estás al día!"
          description="Votaste todas las propuestas abiertas. Cuando alguien proponga algo nuevo, aparecerá aquí."
          action={
            <Link
              to={groupPath(gid, 'wishlist')}
              className={cn(
                TOUCH_TARGET,
                'inline-flex items-center justify-center rounded-control border border-primary bg-primary px-4 font-bold text-on-primary',
              )}
            >
              Ver la wishlist
            </Link>
          }
        />
      )}
    </>
  );
}

function QueueCard({
  proposal,
  onVote,
  copRate,
}: {
  proposal: Proposal;
  onVote: (vote: Vote) => void;
  copRate?: { jpyToCop: number; jpyToUsd: number };
}) {
  const start = useRef<number | null>(null);

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    start.current = e.clientX;
  }
  function onPointerUp(e: PointerEvent<HTMLElement>) {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    start.current = null;
    if (dx >= SWIPE_PX) onVote(1);
    else if (dx <= -SWIPE_PX) onVote(-1);
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <Card
        as="article"
        aria-labelledby="propuesta-actual"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
        className="flex min-h-48 touch-pan-y flex-col gap-2 select-none"
      >
        <p className="text-sm text-muted">
          {PROPOSAL_CATEGORY_LABEL[proposal.category]} · {cityLabel(proposal.cityId)}
        </p>
        <h2 id="propuesta-actual" className="font-display text-2xl font-bold">
          {proposal.title}
        </h2>
        <SeedTag proposal={proposal} />
        {proposal.costJpy !== null && (
          <p>
            <strong>{formatJpy(proposal.costJpy)}</strong>
            {copRate && (
              <span className="text-muted">
                {' '}
                ≈ {formatCop(fromJpy(proposal.costJpy, 'COP', copRate))}
              </span>
            )}{' '}
            <span className="text-sm text-muted">por persona</span>
          </p>
        )}
        {proposal.note && <p className="whitespace-pre-line">{proposal.note}</p>}
        {proposal.link && (
          <a
            href={proposal.link}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(TOUCH_TARGET, 'inline-flex items-center font-bold text-text underline')}
          >
            Abrir el link
          </a>
        )}
        <p className="mt-auto text-sm text-muted">
          Desliza a la derecha para Quiero o a la izquierda para Paso.
        </p>
      </Card>

      <div role="group" aria-label="Tu voto" className="grid grid-cols-3 gap-2">
        {VOTE_OPTIONS.map(({ vote, label }) => (
          <button
            key={vote}
            type="button"
            onClick={() => onVote(vote)}
            className={cn(
              'min-h-16 rounded-control border px-2 text-lg font-bold',
              vote === 1
                ? 'border-primary bg-primary text-on-primary'
                : 'border-border bg-surface text-text',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
