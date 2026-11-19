import { Navigate, type RouteObject } from 'react-router';
import { AppShell } from '@features/shell/AppShell';
import {
  DecisionsPage,
  HomePage,
  ItineraryPage,
  MorePage,
  NotFoundPage,
  WishlistPage,
} from '@features/shell/pages';
import { Welcome } from './Welcome';

/**
 * Árbol de rutas (design §9). `App` lo monta con un router de navegador y los tests con uno en memoria.
 * Rutas de la Etapa 2 (`/g/:gid/trip/...`) llegan en T-094; `/join/:code` en T-015.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <Welcome /> },
  {
    path: '/g/:gid',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="home" replace /> },
      { path: 'home', element: <HomePage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: 'itinerary', element: <ItineraryPage /> },
      { path: 'decisions', element: <DecisionsPage /> },
      { path: 'more', element: <MorePage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
