import { useParams } from 'react-router';
import type { Decision, Member } from '@data/index';
import { buildDecisionBoard, type DecisionWithResult } from '@domain/decisions';
import { useSessionUser } from '@features/auth';
import { useGroup } from '@features/groups';
import { EmptyState, Hanko, PageHeader } from '@ui/components';
import { DecisionCard } from './DecisionCard';
import { useDecisions, useNow } from './useDecisions';

/** Tablero de decisiones (T-030 · PLAN-08.1, 08.2). */
export function DecisionsPage() {
  const { gid = '' } = useParams();
  const user = useSessionUser();
  const state = useDecisions(gid);
  const group = useGroup(gid);
  const list = state.status === 'ready' ? state.decisions : [];
  const now = useNow(list.map((d) => d.closesAt));
  const failed = state.status === 'error' || group.status === 'error';
  // Sin miembros cargados el resultado sería falso (0 votos, "ya votaron todos"): se espera a tenerlos.
  const members = group.status === 'ready' && group.members.length > 0 ? group.members : null;
  const board = members
    ? buildDecisionBoard(
        list,
        members.map((m) => m.uid),
        now,
      )
    : null;
  const ready = !failed && state.status === 'ready' && members !== null && board !== null;

  return (
    <>
      <PageHeader title="Decisiones" />
      {failed && (
        <p role="alert" className="text-sm font-bold text-danger">
          No pudimos cargar las decisiones. Revisa la conexión y vuelve a intentarlo.
        </p>
      )}
      {!failed && !ready && <p className="text-sm text-muted">Cargando decisiones…</p>}
      {ready && list.length === 0 && (
        <EmptyState
          illustration={<Hanko char="決" size="lg" tone="muted" />}
          title="Decidan lo importante"
          description="Ciudades, fechas y presupuesto se votan aquí, cada pregunta con su fecha de cierre."
        />
      )}
      {ready && list.length > 0 && (
        <div className="flex flex-col gap-6">
          <Section title="Abiertas" items={board.open} {...{ gid, members, uid: user.uid }} />
          <Section
            title="Cerradas"
            items={[...board.needsOrganizer, ...board.decided]}
            {...{ gid, members, uid: user.uid }}
          />
          {/* Espacio para que el botón flotante no tape lo último. */}
          <div aria-hidden="true" className="h-24" />
        </div>
      )}
    </>
  );
}

function Section({
  title,
  items,
  gid,
  members,
  uid,
}: {
  title: string;
  items: DecisionWithResult<Decision>[];
  gid: string;
  members: readonly Member[];
  uid: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-bold">{title}</h2>
      <ul aria-label={title} className="flex flex-col gap-3">
        {items.map(({ decision, result }) => (
          <DecisionCard
            key={decision.id}
            groupId={gid}
            decision={decision}
            result={result}
            members={members}
            uid={uid}
          />
        ))}
      </ul>
    </section>
  );
}
