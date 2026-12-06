import { Navigate, type RouteObject } from 'react-router';
import { LoginPage, RequireSession } from '@features/auth';
import { DecisionsPage, NewDecisionPage } from '@features/decisions';
import { JoinRoute, NewGroupPage } from '@features/groups';
import { OnboardingPage, RequireProfile } from '@features/profile';
import { AppShell } from '@features/shell/AppShell';
import { NewProposalPage, VoteQueuePage, WishlistPage } from '@features/wishlist';
import { HomePage, ItineraryPage, MorePage, NotFoundPage } from '@features/shell/pages';
import { Welcome } from './Welcome';

/**
 * Árbol de rutas (design §9). `App` lo monta con un router de navegador y los tests con uno en memoria.
 * Todo lo que está bajo `/g/:gid` exige sesión (T-012) y perfil (T-013, el Prólogo en `/onboarding`). Rutas de la Etapa 2 (`/g/:gid/trip/...`) llegan
 * en T-094. `/join/:code` (T-015) guarda el código antes de pedir sesión.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <Welcome /> },
  { path: '/login', element: <LoginPage /> },
  {
    path: '/onboarding',
    element: (
      <RequireSession>
        <OnboardingPage />
      </RequireSession>
    ),
  },
  {
    path: '/new-group',
    element: (
      <RequireSession>
        <RequireProfile>
          <NewGroupPage />
        </RequireProfile>
      </RequireSession>
    ),
  },
  { path: '/join', element: <JoinRoute /> },
  { path: '/join/:code', element: <JoinRoute /> },
  {
    path: '/g/:gid',
    element: (
      <RequireSession>
        <RequireProfile>
          <AppShell />
        </RequireProfile>
      </RequireSession>
    ),
    children: [
      { index: true, element: <Navigate to="home" replace /> },
      { path: 'home', element: <HomePage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: 'wishlist/new', element: <NewProposalPage /> },
      { path: 'wishlist/vote', element: <VoteQueuePage /> },
      { path: 'itinerary', element: <ItineraryPage /> },
      { path: 'decisions', element: <DecisionsPage /> },
      { path: 'decisions/new', element: <NewDecisionPage /> },
      { path: 'more', element: <MorePage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
