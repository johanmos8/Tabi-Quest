import { vi } from 'vitest';
import type { FeedEvent, FeedRepository } from '@data/index';

/** Feed en memoria para tests de pantalla; `push` agrega un evento y vuelve a emitir. */
export function createFakeFeed(initial: FeedEvent[] = []) {
  const events = [...initial];
  const listeners = new Set<(list: FeedEvent[]) => void>();
  const feed = {
    subscribe: vi.fn<FeedRepository['subscribe']>((_groupId, callbacks) => {
      const next = (list: FeedEvent[]) => callbacks.next(list);
      listeners.add(next);
      next([...events]);
      return () => {
        listeners.delete(next);
      };
    }),
  };
  const push = (event: FeedEvent) => {
    events.unshift(event);
    listeners.forEach((l) => l([...events]));
  };
  return { feed, push };
}
