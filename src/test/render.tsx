import { render } from '@testing-library/react';
import axe from 'axe-core';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppContainerProvider } from '@app/AppContainerProvider';
import type { AppContainer } from '@app/container';
import { routes } from '@app/routes';
import type {
  AuthRepository,
  DecisionRepository,
  FeedRepository,
  GroupRepository,
  ProfileRepository,
  ProposalRepository,
  RatesRepository,
} from '@data/index';
import { SessionProvider } from '@features/auth';
import { ToastProvider } from '@ui/components';
import { createFakeAuth } from './fakeAuth';
import { createFakeDecisions } from './fakeDecisions';
import { createFakeFeed } from './fakeFeed';
import { createFakeGroups } from './fakeGroups';
import { createFakeProfiles } from './fakeProfiles';
import { createFakeProposals, createFakeRates } from './fakeProposals';

export interface RenderOptions {
  /** Auth falso; por defecto, Ana con sesión iniciada. */
  auth?: AuthRepository;
  /** Perfiles falsos; por defecto Ana ya tiene perfil. */
  profiles?: ProfileRepository;
  /** Grupos falsos (crear, unirse…); por defecto, el grupo g1 de createFakeGroups. */
  groups?: Partial<GroupRepository>;
  /** Propuestas falsas; por defecto, ninguna. */
  proposals?: Partial<ProposalRepository>;
  /** Tasas falsas; por defecto, sin tasa (el job aún no corrió). */
  rates?: RatesRepository;
  /** Feed falso; por defecto, vacío. */
  feed?: FeedRepository;
  /** Decisiones falsas; por defecto, ninguna. */
  decisions?: Partial<DecisionRepository>;
  onSignedOut?: () => void;
}

/** Monta las rutas reales de la app en memoria, empezando en `path`, con sesión (falsa) disponible. */
export function renderAt(path: string, options: RenderOptions = {}) {
  const auth = options.auth ?? createFakeAuth().auth;
  const profiles = options.profiles ?? createFakeProfiles().profiles;
  // Las pantallas que aún no usan datos del grupo solo necesitan sesión y perfil.
  const container = {
    auth,
    profiles,
    groups: { ...createFakeGroups().groups, ...options.groups },
    proposals: { ...createFakeProposals().proposals, ...options.proposals },
    rates: options.rates ?? createFakeRates().rates,
    decisions: { ...createFakeDecisions().decisions, ...options.decisions },
    feed: options.feed ?? createFakeFeed().feed,
  } as unknown as AppContainer;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <AppContainerProvider container={container}>
      <SessionProvider onSignedOut={options.onSignedOut ?? (() => undefined)}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </SessionProvider>
    </AppContainerProvider>,
  );
  return { router, ...result };
}

/**
 * Corre axe sobre el documento y devuelve las violaciones legibles.
 * `color-contrast` se desactiva porque jsdom no aplica CSS: el contraste lo cubre tokens.contrast.test.ts.
 */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  const result = await axe.run(root, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map(
    (v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}
