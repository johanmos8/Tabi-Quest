import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/index';
import { createFakeProposals, proposal } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';
import { VOTE_FAILED_MESSAGE } from './voteMessages';

/** T-022 · PLAN-03.1–03.3, 03.5: votar Quiero / Me da igual / Paso y ver quién votó qué. */

async function openWishlist(votes: Record<string, -1 | 0 | 1> = { ana: 1 }) {
  const fake = createFakeProposals([proposal({ id: 'p1', title: 'Fushimi Inari', votes })]);
  renderAt('/g/g1/wishlist', { proposals: fake.proposals });
  const bar = await screen.findByRole('group', { name: 'Tu voto para «Fushimi Inari»' });
  return { ...fake, bar: within(bar) };
}

const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true';

describe('votar', () => {
  it('el voto automático del autor aparece como Quiero (PLAN-03.5)', async () => {
    const { bar } = await openWishlist();
    expect(pressed(bar.getByRole('button', { name: /^Quiero/ }))).toBe(true);
    expect(pressed(bar.getByRole('button', { name: /^Me da igual/ }))).toBe(false);
    expect(pressed(bar.getByRole('button', { name: /^Paso/ }))).toBe(false);
    expect(screen.getByText('Puntaje +1')).toBeInTheDocument();
  });

  it('cambiar el voto lo reemplaza, nunca acumula (PLAN-03.2)', async () => {
    const user = userEvent.setup();
    const { proposals, bar } = await openWishlist();

    await user.click(bar.getByRole('button', { name: /^Paso/ }));
    expect(proposals.vote).toHaveBeenCalledWith('g1', 'p1', 'ana', -1);
    await waitFor(() => expect(pressed(bar.getByRole('button', { name: /^Paso/ }))).toBe(true));
    expect(pressed(bar.getByRole('button', { name: /^Quiero/ }))).toBe(false);
    expect(screen.getByText('Puntaje −1')).toBeInTheDocument();
    expect(screen.getByText(/1 de 2 votaron/)).toBeInTheDocument();

    await user.click(bar.getByRole('button', { name: /^Me da igual/ }));
    expect(proposals.vote).toHaveBeenLastCalledWith('g1', 'p1', 'ana', 0);
    await waitFor(() => expect(screen.getByText('Puntaje 0')).toBeInTheDocument());
  });

  it('tocar el voto que ya tienes no escribe nada', async () => {
    const user = userEvent.setup();
    const { proposals, bar } = await openWishlist();
    await user.click(bar.getByRole('button', { name: /^Quiero/ }));
    expect(proposals.vote).not.toHaveBeenCalled();
  });

  it('muestra quién votó qué con su avatar y nombre (PLAN-03.3)', async () => {
    await openWishlist({ ana: 1, beto: 0 });
    const who = within(screen.getByRole('list', { name: 'Quién votó qué' }));
    const rows = who.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Quiero:Ana');
    expect(rows[1]).toHaveTextContent('Me da igual:Beto');
    expect(screen.getByText('Puntaje +1')).toBeInTheDocument();
    expect(screen.getByText(/2 de 2 votaron/)).toBeInTheDocument();
  });

  it('el voto de alguien que ya no es del grupo no cuenta ni se muestra', async () => {
    await openWishlist({ ana: 1, carla: -1 });
    expect(screen.getByText('Puntaje +1')).toBeInTheDocument();
    expect(screen.queryByText('Paso:')).not.toBeInTheDocument();
  });

  it('si el voto no se puede guardar, avisa', async () => {
    const user = userEvent.setup();
    const { proposals, bar } = await openWishlist();
    proposals.vote.mockRejectedValueOnce(new DataError('invalid-argument', 'x'));
    await user.click(bar.getByRole('button', { name: /^Paso/ }));
    expect(await screen.findByText(VOTE_FAILED_MESSAGE)).toBeInTheDocument();
  });

  it('si el servidor lo rechaza después, también avisa', async () => {
    const user = userEvent.setup();
    const { proposals, bar } = await openWishlist();
    const committed = Promise.reject(new DataError('permission-denied', 'x'));
    committed.catch(() => undefined);
    proposals.vote.mockResolvedValueOnce({ value: undefined, committed });
    await user.click(bar.getByRole('button', { name: /^Paso/ }));
    expect(await screen.findByText(VOTE_FAILED_MESSAGE)).toBeInTheDocument();
  });

  it('no tiene violaciones de axe', async () => {
    await openWishlist({ ana: 1, beto: -1 });
    expect(await axeViolations()).toEqual([]);
  });
});
