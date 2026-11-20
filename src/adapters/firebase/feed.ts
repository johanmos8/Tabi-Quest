import { collection, limit, orderBy, query, type Firestore } from 'firebase/firestore';
import { parseFeedEvent, type FeedRepository } from '@data/feed';
import { ESTIMATE, subscribeQuery } from './subscribe';

/** Tamaño de página del feed (design §3.3: se pagina de 30 en 30; la paginación completa llega con T-066). */
export const FEED_PAGE_SIZE = 30;

/** `FeedRepository` sobre Firestore (T-025). */
export function createFirestoreFeed(db: Firestore): FeedRepository {
  return {
    subscribe(groupId, callbacks) {
      return subscribeQuery(
        query(
          collection(db, 'groups', groupId, 'feed'),
          orderBy('at', 'desc'),
          limit(FEED_PAGE_SIZE),
        ),
        (snap) => parseFeedEvent(snap.id, snap.data(ESTIMATE)),
        callbacks,
      );
    },
  };
}
