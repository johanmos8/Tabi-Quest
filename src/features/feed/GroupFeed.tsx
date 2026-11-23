import { useEffect, useState } from 'react';
import { useAppContainer } from '@app/appContainerContext';
import type { FeedEvent } from '@data/index';
import { useGroup } from '@features/groups';
import { useProposals } from '@features/wishlist';
import { feedEventText } from '@domain/feed';
import { Card } from '@ui/components';

/** Cuántos eventos se muestran en Inicio (el feed completo con paginación llega con T-066). */
const SHOWN = 8;

const TIME = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * "Lo último del grupo" (T-025 · PLAN-04.2, 04.5): aprobaciones y descartes del grupo, cambios del
 * organizador y decisiones cerradas, los más recientes primero, en tiempo real.
 */
export function GroupFeed({ groupId }: { groupId: string }) {
  const { feed } = useAppContainer();
  const [events, setEvents] = useState<{ id: string; list: FeedEvent[] } | null>(null);
  const proposals = useProposals(groupId);
  const group = useGroup(groupId);

  useEffect(
    () =>
      feed.subscribe(groupId, {
        next: (list) => setEvents({ id: groupId, list }),
        // Sin feed (p. ej. sin red la primera vez) la sección simplemente no aparece.
        error: () => setEvents({ id: groupId, list: [] }),
      }),
    [feed, groupId],
  );

  const list = events?.id === groupId ? events.list : [];
  if (list.length === 0) return null;

  const titles = new Map(
    proposals.status === 'ready' ? proposals.proposals.map((p) => [p.id, p.title]) : [],
  );
  const names = new Map(
    group.status === 'ready' ? group.members.map((m) => [m.uid, m.nickname]) : [],
  );

  return (
    <Card as="section" aria-labelledby="feed" className="flex flex-col gap-3">
      <h2 id="feed" className="font-display text-lg font-bold">
        Lo último del grupo
      </h2>
      <ul className="flex flex-col gap-2">
        {list.slice(0, SHOWN).map((event) => (
          <li
            key={event.id}
            className="flex flex-col border-t border-border pt-2 first:border-0 first:pt-0"
          >
            <span>
              {feedEventText(
                event,
                titles.get(event.refId) ?? null,
                event.actorId ? (names.get(event.actorId) ?? null) : null,
              )}
            </span>
            {event.at !== null && (
              <time dateTime={new Date(event.at).toISOString()} className="text-sm text-muted">
                {TIME.format(event.at)}
              </time>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
