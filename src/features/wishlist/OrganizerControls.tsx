import { useAppContainer } from '@app/appContainerContext';
import type { Member, Proposal } from '@data/index';
import { PROPOSAL_STATUS_LABEL, type ManualStatus } from '@domain/proposals';
import { Button, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { OVERRIDE_FAILED_MESSAGE } from './messages';

const ACTIONS: readonly { status: ManualStatus; label: string }[] = [
  { status: 'approved', label: 'Aprobar' },
  { status: 'discarded', label: 'Descartar' },
  { status: 'open', label: 'Reabrir' },
];

/**
 * Override del organizador (T-025 · PLAN-04.5): aprobar, descartar o reabrir a mano, o volver al
 * cálculo automático. Queda registrado quién lo hizo (en la propuesta y en el feed). El grupo aprueba
 * con sus votos (D8): esto es para empates y casos especiales, por eso va plegado.
 */
export function OrganizerControls({
  groupId,
  proposal,
  uid,
}: {
  groupId: string;
  proposal: Proposal;
  uid: string;
}) {
  const repo = useAppContainer().proposals;
  const toast = useToast();

  async function set(status: ManualStatus | null) {
    try {
      const { committed } = await repo.setManualStatus(groupId, proposal.id, uid, status);
      committed.catch(() => toast({ title: OVERRIDE_FAILED_MESSAGE, tone: 'danger' }));
    } catch {
      toast({ title: OVERRIDE_FAILED_MESSAGE, tone: 'danger' });
    }
  }

  return (
    <details className="mt-2 rounded-control border border-border">
      <summary
        className={cn(TOUCH_TARGET, 'flex cursor-pointer items-center px-3 text-sm font-bold')}
      >
        Opciones del organizador
      </summary>
      <div className="flex flex-col gap-2 border-t border-border p-3">
        <p className="text-sm text-muted">
          El grupo decide con sus votos. Úsalo para desempatar o casos especiales; queda registrado.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {ACTIONS.map(({ status, label }) => (
            <Button
              key={status}
              variant="secondary"
              aria-pressed={proposal.manualStatus === status}
              onClick={() => void set(status)}
            >
              {label}
            </Button>
          ))}
        </div>
        {proposal.manualStatus && (
          <Button variant="ghost" onClick={() => void set(null)}>
            Volver a lo que digan los votos
          </Button>
        )}
      </div>
    </details>
  );
}

/** "Marcada como Aprobada por Ana" (PLAN-04.5: quién lo hizo). */
export function ManualNote({
  proposal,
  members,
}: {
  proposal: Proposal;
  members: readonly Member[];
}) {
  if (!proposal.manualStatus) return null;
  const who = members.find((m) => m.uid === proposal.manualBy)?.nickname ?? 'el organizador';
  return (
    <p className="text-sm text-muted">
      Marcada como {PROPOSAL_STATUS_LABEL[proposal.manualStatus]} por {who}
    </p>
  );
}
