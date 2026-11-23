import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/index';
import { createFakeProposals, createFakeRates, proposal, RATES } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';
import { VOTE_FAILED_MESSAGE } from './voteMessages';

/** T-023 · PLAN-03.4: "Por votar", una tarjeta por pantalla. Ana y Beto son el grupo (fakeGroups). */

function seed() {
  return createFakeProposals([
    proposal({ id: 'a', title: 'Fushimi Inari', votes: { beto: 1 }, createdAt: 1 }),
    proposal({ id: 'b', title: 'Ramen Ichiran', votes: {}, createdAt: 2, costJpy: 1000 }),
    proposal({ id: 'c', title: 'Ya votada', votes: { ana: 1 }, createdAt: 0 }),
  ]);
}

async function openQueue(fake = seed(), options: Parameters<typeof renderAt>[1] = {}) {
  const result = renderAt('/g/g1/wishlist/vote', { proposals: fake.proposals, ...options });
  await screen.findByRole('heading', { name: 'Por votar' });
  return { ...fake, ...result };
}

describe('Por votar', () => {
  it('muestra una sola propuesta, la más antigua sin tu voto, y cuántas faltan', async () => {
    await openQueue();
    expect(await screen.findByRole('heading', { name: 'Fushimi Inari' })).toBeInTheDocument();
    expect(screen.queryByText('Ramen Ichiran')).not.toBeInTheDocument();
    expect(screen.queryByText('Ya votada')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Faltan 2');
  });

  it('tras votar pasa a la siguiente, y al final dice "¡Estás al día!"', async () => {
    const user = userEvent.setup();
    const { proposals } = await openQueue(seed(), { rates: createFakeRates(RATES).rates });
    await screen.findByRole('heading', { name: 'Fushimi Inari' });

    await user.click(screen.getByRole('button', { name: 'Quiero' }));
    expect(proposals.vote).toHaveBeenCalledWith('g1', 'a', 'ana', 1);
    expect(await screen.findByRole('heading', { name: 'Ramen Ichiran' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Falta 1');
    expect(screen.getByText('¥1.000')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Me da igual' }));
    expect(proposals.vote).toHaveBeenLastCalledWith('g1', 'b', 'ana', 0);
    expect(await screen.findByText('¡Estás al día!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver la wishlist' })).toHaveAttribute(
      'href',
      '/g/g1/wishlist',
    );
  });

  it('deslizar a la derecha es Quiero y a la izquierda, Paso', async () => {
    const { proposals } = await openQueue();
    const card = (await screen.findByRole('heading', { name: 'Fushimi Inari' })).closest(
      'article',
    )!;
    fireEvent.pointerDown(card, { clientX: 100 });
    fireEvent.pointerUp(card, { clientX: 220 });
    expect(proposals.vote).toHaveBeenCalledWith('g1', 'a', 'ana', 1);

    const next = (await screen.findByRole('heading', { name: 'Ramen Ichiran' })).closest(
      'article',
    )!;
    fireEvent.pointerDown(next, { clientX: 220 });
    fireEvent.pointerUp(next, { clientX: 100 });
    expect(proposals.vote).toHaveBeenLastCalledWith('g1', 'b', 'ana', -1);
  });

  it('un toque corto o un gesto cancelado no vota', async () => {
    const { proposals } = await openQueue();
    const card = (await screen.findByRole('heading', { name: 'Fushimi Inari' })).closest(
      'article',
    )!;
    fireEvent.pointerDown(card, { clientX: 100 });
    fireEvent.pointerUp(card, { clientX: 130 });
    fireEvent.pointerDown(card, { clientX: 100 });
    fireEvent.pointerCancel(card);
    fireEvent.pointerUp(card, { clientX: 300 });
    expect(proposals.vote).not.toHaveBeenCalled();
  });

  it('si el voto falla, avisa y la propuesta vuelve a la cola', async () => {
    const user = userEvent.setup();
    const fake = seed();
    fake.proposals.vote.mockRejectedValueOnce(new DataError('unknown', 'x'));
    await openQueue(fake);
    await user.click(await screen.findByRole('button', { name: 'Paso' }));
    expect(await screen.findByText(VOTE_FAILED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fushimi Inari' })).toBeInTheDocument();
  });

  it('si el servidor lo rechaza después, también avisa', async () => {
    const user = userEvent.setup();
    const fake = seed();
    const committed = Promise.reject(new DataError('permission-denied', 'x'));
    committed.catch(() => undefined);
    fake.proposals.vote.mockResolvedValueOnce({ value: undefined, committed });
    await openQueue(fake);
    await user.click(await screen.findByRole('button', { name: 'Paso' }));
    expect(await screen.findByText(VOTE_FAILED_MESSAGE)).toBeInTheDocument();
  });

  it('muestra la nota y el link de la propuesta', async () => {
    await openQueue(
      createFakeProposals([
        proposal({
          id: 'x',
          title: 'TeamLab',
          votes: {},
          note: 'Reservar con tiempo',
          link: 'https://teamlab.art',
        }),
      ]),
    );
    expect(await screen.findByText('Reservar con tiempo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir el link' })).toHaveAttribute(
      'href',
      'https://teamlab.art',
    );
  });

  it('si falla la carga, lo dice', async () => {
    const fake = seed();
    fake.proposals.subscribe.mockImplementation((_g, cb) => {
      cb.error?.(new DataError('permission-denied', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/wishlist/vote', { proposals: fake.proposals });
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las propuestas');
  });

  it('mientras carga, lo avisa', async () => {
    const fake = seed();
    fake.proposals.subscribe.mockImplementation(() => () => undefined);
    renderAt('/g/g1/wishlist/vote', { proposals: fake.proposals });
    expect(await screen.findByText('Cargando propuestas…')).toBeInTheDocument();
  });

  it('no tiene violaciones de axe', async () => {
    await openQueue();
    await screen.findByRole('heading', { name: 'Fushimi Inari' });
    expect(await axeViolations()).toEqual([]);
  });
});

describe('entrada desde la Wishlist', () => {
  it('dice cuántas te faltan y lleva a "Por votar"', async () => {
    const user = userEvent.setup();
    const { proposals } = seed();
    const { router } = renderAt('/g/g1/wishlist', { proposals });
    await user.click(await screen.findByRole('link', { name: /Por votar.*Te faltan 2/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/wishlist/vote'));
  });

  it('al día, no aparece', async () => {
    const { proposals } = createFakeProposals([proposal({ id: 'c', title: 'Ya votada' })]);
    renderAt('/g/g1/wishlist', { proposals });
    await screen.findByText('Ya votada');
    expect(screen.queryByRole('link', { name: /Por votar/ })).not.toBeInTheDocument();
  });
});
