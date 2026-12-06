import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/index';
import { createFakeFeed } from '../../test/fakeFeed';
import { createFakeGroups, GROUP } from '../../test/fakeGroups';
import { createFakeProposals, proposal } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';
import { OVERRIDE_FAILED_MESSAGE } from './messages';

/**
 * T-025 · PLAN-04.2, 04.3, 04.5, 04.6. El grupo de fakeGroups es Ana (organizadora) y Beto: con 2
 * miembros, la mayoría es 2.
 */

describe('asentar lo que el grupo decidió', () => {
  it('si los dos quieren, la propuesta se asienta como aprobada (una sola vez)', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'Fushimi Inari', votes: { ana: 1, beto: 1 } }),
      proposal({ id: 'p2', title: 'Abierta', votes: { ana: 1 } }),
    ]);
    renderAt('/g/g1/wishlist', { proposals });
    await waitFor(() => expect(proposals.settle).toHaveBeenCalledWith('g1', 'p1', 'approved'));
    expect(proposals.settle).toHaveBeenCalledTimes(1);
  });

  it('si los dos pasan, se asienta como descartada', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'Karaoke', votes: { ana: -1, beto: -1 } }),
    ]);
    renderAt('/g/g1/wishlist', { proposals });
    await waitFor(() => expect(proposals.settle).toHaveBeenCalledWith('g1', 'p1', 'discarded'));
  });

  it('lo ya asentado o marcado a mano no se vuelve a escribir', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'A', votes: { ana: 1, beto: 1 }, settledStatus: 'approved' }),
      proposal({ id: 'p2', title: 'B', votes: { ana: 1, beto: 1 }, manualStatus: 'open' }),
    ]);
    renderAt('/g/g1/wishlist', { proposals });
    await screen.findByRole('list', { name: 'Propuestas' });
    expect(proposals.settle).not.toHaveBeenCalled();
  });

  it('con la lista de miembros incompleta no asienta (podría aprobar con menos gente)', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'A', votes: { ana: 1, beto: 1 } }),
    ]);
    // El servidor dice 6 miembros, pero solo llegaron 2.
    const { groups } = createFakeGroups({ ...GROUP, memberCount: 6 });
    renderAt('/g/g1/wishlist', { proposals, groups });
    await screen.findByRole('list', { name: 'Propuestas' });
    expect(proposals.settle).not.toHaveBeenCalled();
  });

  it('también desde "Por votar", y un fallo no rompe la pantalla', async () => {
    const fake = createFakeProposals([
      proposal({ id: 'p1', title: 'A', votes: { ana: 1, beto: 1 } }),
      proposal({ id: 'p2', title: 'Pendiente', votes: { beto: 1 } }),
    ]);
    fake.proposals.settle.mockRejectedValueOnce(new DataError('unknown', 'x'));
    renderAt('/g/g1/wishlist/vote', { proposals: fake.proposals });
    await waitFor(() => expect(fake.proposals.settle).toHaveBeenCalledWith('g1', 'p1', 'approved'));
    expect(await screen.findByRole('heading', { name: 'Pendiente' })).toBeInTheDocument();
  });
});

describe('opciones del organizador (PLAN-04.5)', () => {
  const one = () =>
    createFakeProposals([proposal({ id: 'p1', title: 'Fushimi Inari', votes: { ana: 1 } })]);

  it('descarta a mano, queda registrado quién y puede volver a los votos', async () => {
    const user = userEvent.setup();
    const { proposals } = one();
    renderAt('/g/g1/wishlist', { proposals });
    await user.click(await screen.findByText('Opciones del organizador'));
    await user.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(proposals.setManualStatus).toHaveBeenCalledWith('g1', 'p1', 'ana', 'discarded');
    expect(await screen.findByText('Marcada como Descartada por Ana')).toBeInTheDocument();
    const [item] = Array.from(screen.getByRole('list', { name: 'Propuestas' }).children);
    expect(within(item as HTMLElement).getAllByText('Descartada').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Volver a lo que digan los votos' }));
    expect(proposals.setManualStatus).toHaveBeenLastCalledWith('g1', 'p1', 'ana', null);
    await waitFor(() => expect(screen.queryByText(/Marcada como/)).not.toBeInTheDocument());
  });

  it('aprobar y reabrir', async () => {
    const user = userEvent.setup();
    const { proposals } = one();
    renderAt('/g/g1/wishlist', { proposals });
    await user.click(await screen.findByText('Opciones del organizador'));
    await user.click(screen.getByRole('button', { name: 'Aprobar' }));
    expect(proposals.setManualStatus).toHaveBeenLastCalledWith('g1', 'p1', 'ana', 'approved');
    await user.click(screen.getByRole('button', { name: 'Reabrir' }));
    expect(proposals.setManualStatus).toHaveBeenLastCalledWith('g1', 'p1', 'ana', 'open');
  });

  it('si no se guarda, avisa (al escribir o al confirmar el servidor)', async () => {
    const user = userEvent.setup();
    const { proposals } = one();
    proposals.setManualStatus.mockRejectedValueOnce(new DataError('unknown', 'x'));
    const committed = Promise.reject(new DataError('permission-denied', 'x'));
    committed.catch(() => undefined);
    proposals.setManualStatus.mockResolvedValueOnce({ value: undefined, committed });
    renderAt('/g/g1/wishlist', { proposals });
    await user.click(await screen.findByText('Opciones del organizador'));
    await user.click(screen.getByRole('button', { name: 'Aprobar' }));
    expect(await screen.findByText(OVERRIDE_FAILED_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(screen.getAllByText(OVERRIDE_FAILED_MESSAGE).length).toBeGreaterThan(0),
    );
  });

  it('un miembro no las ve; si el organizador ya no está, se nombra genérico', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'X', manualStatus: 'approved', manualBy: 'ex' }),
    ]);
    renderAt('/g/g1/wishlist', {
      proposals,
      groups: createFakeGroups({ ...GROUP, ownerIds: ['beto'] }).groups,
    });
    expect(await screen.findByText('Marcada como Aprobada por el organizador')).toBeInTheDocument();
    expect(screen.queryByText('Opciones del organizador')).not.toBeInTheDocument();
  });
});

describe('Lo último del grupo (Inicio)', () => {
  it('muestra los eventos con el título de la propuesta y quién lo hizo', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'p1', title: 'Fushimi Inari' }),
      proposal({ id: 'p2', title: 'Karaoke' }),
    ]);
    const { feed } = createFakeFeed([
      {
        id: 'manual_p2_x',
        type: 'proposal-manual',
        refId: 'p2',
        actorId: 'ana',
        at: Date.UTC(2026, 10, 23, 15),
        data: { manualStatus: 'discarded' },
      },
      {
        id: 'approved_p1',
        type: 'proposal-approved',
        refId: 'p1',
        actorId: null,
        at: null,
        data: {},
      },
    ]);
    renderAt('/g/g1/home', { proposals, feed });
    const section = within(await screen.findByRole('region', { name: 'Lo último del grupo' }));
    const rows = section.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Ana descartó «Karaoke»');
    expect(within(rows[0]!).getByText(/23 de nov/)).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('El grupo aprobó «Fushimi Inari»');
    expect(await axeViolations()).toEqual([]);
  });

  it('sin eventos (o si el feed falla) la sección no aparece', async () => {
    const { feed } = createFakeFeed();
    const { unmount } = renderAt('/g/g1/home', { feed });
    await screen.findByRole('heading', { name: 'Inicio' });
    expect(screen.queryByText('Lo último del grupo')).not.toBeInTheDocument();
    unmount();

    const failing = createFakeFeed();
    failing.feed.subscribe.mockImplementation((_g, cb) => {
      cb.error?.(new DataError('unavailable', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/home', { feed: failing.feed });
    await screen.findByRole('heading', { name: 'Inicio' });
    expect(screen.queryByText('Lo último del grupo')).not.toBeInTheDocument();
  });
});
