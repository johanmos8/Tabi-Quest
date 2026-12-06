import { useAppContainer } from '@app/appContainerContext';
import type { Decision, Member } from '@data/index';
import {
  DECISION_STATUS_LABEL,
  orderedOptions,
  validateDecisionVote,
  type DecisionResult,
} from '@domain/decisions';
import { Card, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { formatClosing } from './closingTime';
import { DECISION_VOTE_FAILED_MESSAGE, KEEP_ONE_OPTION_MESSAGE } from './messages';

/**
 * Una decisión (T-030 · PLAN-08.2): votar con un toque, conteo en vivo y quién falta. Cerrada, queda en
 * solo lectura; el cierre anticipado, el desempate y la pestaña "Decidido" llegan en T-031.
 */
export function DecisionCard({
  groupId,
  decision,
  result,
  members,
  uid,
}: {
  groupId: string;
  decision: Decision;
  result: DecisionResult;
  members: readonly Member[];
  uid: string;
}) {
  const { decisions } = useAppContainer();
  const toast = useToast();
  const open = result.status === 'open';
  const mine = Object.hasOwn(decision.votes, uid) ? (decision.votes[uid] ?? []) : [];
  const missing = members.filter((m) => result.pending.includes(m.uid)).map((m) => m.nickname);

  async function choose(id: string) {
    let next: string[];
    if (!decision.multi) {
      if (mine.includes(id)) return;
      next = [id];
    } else if (mine.includes(id)) {
      next = mine.filter((o) => o !== id);
    } else {
      next = [...mine, id];
    }
    if (next.length === 0) {
      toast({ title: KEEP_ONE_OPTION_MESSAGE });
      return;
    }
    const valid = validateDecisionVote(decision, next);
    if (!valid.ok) {
      toast({ title: valid.error, tone: 'danger' });
      return;
    }
    const failed = () => toast({ title: DECISION_VOTE_FAILED_MESSAGE, tone: 'danger' });
    try {
      const { committed } = await decisions.vote(groupId, decision.id, uid, valid.value);
      committed.catch(failed);
    } catch {
      failed();
    }
  }

  return (
    <Card as="li" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-muted">{DECISION_STATUS_LABEL[result.status]}</p>
        <h3 className="font-display text-lg font-bold wrap-anywhere">{decision.question}</h3>
        {decision.description && (
          <p className="text-sm text-muted wrap-anywhere">{decision.description}</p>
        )}
        <p className="text-sm text-muted">
          {open ? 'Cierra' : 'Cerró'}:{' '}
          <time
            dateTime={new Date(
              open ? decision.closesAt : (decision.closedAt ?? decision.closesAt),
            ).toISOString()}
          >
            {formatClosing(open ? decision.closesAt : (decision.closedAt ?? decision.closesAt))}
          </time>
        </p>
      </div>

      {open && (
        <p className="text-sm">
          {decision.multi ? 'Puedes elegir varias opciones.' : 'Elige una opción.'}
        </p>
      )}

      {open ? (
        <div
          role="group"
          aria-label={`Tu voto para «${decision.question}»`}
          className="flex flex-col gap-2"
        >
          {orderedOptions(decision.options).map(({ id, label }) => {
            const pressed = mine.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={pressed}
                onClick={() => void choose(id)}
                className={cn(
                  TOUCH_TARGET,
                  'flex items-center justify-between gap-3 rounded-control border px-4 py-2 text-left font-bold',
                  pressed
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-border bg-surface text-text',
                )}
              >
                <span className="wrap-anywhere">{label}</span>
                <span className="shrink-0 text-sm font-normal">
                  {votesLabel(result.counts[id] ?? 0)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <ul aria-label="Resultado" className="flex flex-col gap-2">
          {orderedOptions(decision.options).map(({ id, label }) => (
            <li key={id} className="flex items-center justify-between gap-3 text-sm">
              <span className={cn('wrap-anywhere', result.resultOptionId === id && 'font-bold')}>
                {label}
                {result.resultOptionId === id && ' · Ganadora'}
              </span>
              <span className="shrink-0 text-muted">{votesLabel(result.counts[id] ?? 0)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="text-sm">
        <p>
          <strong>
            {result.voters.length} de {members.length} votaron
          </strong>
        </p>
        {open && (
          <p className="text-muted">
            {missing.length > 0
              ? `${missing.length === 1 ? 'Falta' : 'Faltan'} por votar: ${missing.join(', ')}`
              : 'Ya votaron todos.'}
          </p>
        )}
      </div>
    </Card>
  );
}

function votesLabel(count: number): string {
  return count === 1 ? '1 voto' : `${count} votos`;
}
