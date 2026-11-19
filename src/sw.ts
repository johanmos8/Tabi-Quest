/// <reference lib="webworker" />
/**
 * Service worker (ADR-004, capa "app shell").
 * M1: precache del shell + fallback de navegación para que la app abra sin red (OFF-01.1).
 * M6 añadirá: adjuntos marcados offline, extractos PMTiles y fuentes por skin.
 */
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { ExpirationPlugin } from 'workbox-expiration';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// En la primera instalación el SW toma control de inmediato, así la app ya abre offline
// sin esperar a una segunda visita. Las actualizaciones siguen esperando a SKIP_WAITING.
clientsClaim();

// Toda navegación de la SPA sirve index.html desde caché,
// excepto los handlers de Firebase Auth (/__/auth/*), que deben ir a la red (ADR-003).
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/__\//],
  }),
);

// Fuentes que no estén en el precache (p. ej. las de las skins de M5, que se cargan por chunk):
// cada archivo se guarda la primera vez que se usa. Los nombres llevan hash.
registerRoute(
  ({ request, sameOrigin }) => sameOrigin && request.destination === 'font',
  new CacheFirst({
    cacheName: 'jq-fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  }),
);

// NFR-15: la nueva versión espera hasta que el usuario toque "Recargar".
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});
