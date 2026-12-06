import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '@data/index';
import seed from '../../content/seed-itinerary.json';
import { createFakeGroups, GROUP } from '../../test/fakeGroups';
import { createFakeProposals, proposal } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';
import { SEED_FAILED_MESSAGE } from './messages';

/** T-026 · ITIN-08.1, 08.2, 08.4: el organizador carga o quita el itinerario de ejemplo. Ana es la organizadora. */

const TOTAL = seed.items.length;

afterEach(() => vi.restoreAllMocks());

async function openWishlist(fake = createFakeProposals(), groups = createFakeGroups().groups) {
  renderAt('/g/g1/wishlist', { proposals: fake.proposals, groups });
  await screen.findByRole('heading', { name: 'Itinerario de ejemplo' });
  return fake;
}

describe('cargar el ejemplo', () => {
  it('la organizadora lo carga desde la wishlist vacía: todas las actividades, como propuestas', async () => {
    const user = userEvent.setup();
    const { proposals } = await openWishlist();
    expect(screen.getByText('Propón el primer lugar')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' }));

    expect(proposals.loadSeed).toHaveBeenCalledTimes(1);
    const [groupId, uid, items] = proposals.loadSeed.mock.calls[0]!;
    expect([groupId, uid, items.length]).toEqual(['g1', 'ana', TOTAL]);
    expect(items[0]).toMatchObject({ id: seed.items[0]!.id, day: 1 });
    expect(items.every((i) => i.note === null || typeof i.note === 'string')).toBe(true);

    expect(await screen.findByText(`Cargamos ${TOTAL} propuestas del ejemplo`)).toBeInTheDocument();
    expect(
      screen.getByText(`Hay ${TOTAL} propuestas del ejemplo en la wishlist.`),
    ).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'Propuestas' }));
    expect(list.getAllByText(/^Del itinerario de ejemplo · Día \d+$/)).toHaveLength(TOTAL);
  });

  it('si falla, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const fake = createFakeProposals();
    fake.proposals.loadSeed.mockRejectedValueOnce(new DataError('unavailable', 'x'));
    await openWishlist(fake);
    await user.click(screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(SEED_FAILED_MESSAGE);
    expect(screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' })).toBeEnabled();
  });

  it('sin conexión el botón queda desactivado', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await openWishlist();
    expect(screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' })).toBeDisabled();
    expect(
      screen.getByText('Necesitas conexión para cargar o quitar el ejemplo.'),
    ).toBeInTheDocument();
  });

  it('un miembro no ve la opción', async () => {
    const { proposals } = createFakeProposals([proposal({ id: 'a', title: 'Algo' })]);
    renderAt('/g/g1/wishlist', {
      proposals,
      groups: createFakeGroups({ ...GROUP, ownerIds: ['beto'] }).groups,
    });
    await screen.findByRole('list', { name: 'Propuestas' });
    expect(
      screen.queryByRole('heading', { name: 'Itinerario de ejemplo' }),
    ).not.toBeInTheDocument();
  });
});

describe('quitar el ejemplo (ITIN-08.4)', () => {
  const loaded = () =>
    createFakeProposals([
      proposal({
        id: 'seed-d01-a',
        title: 'Del ejemplo 1',
        source: 'seed',
        suggestedDay: 1,
        votes: {},
      }),
      proposal({
        id: 'seed-d02-b',
        title: 'Del ejemplo 2',
        source: 'seed',
        suggestedDay: 2,
        votes: {},
      }),
      proposal({ id: 'mia', title: 'La mía' }),
    ]);

  it('pide confirmación, quita solo las del ejemplo y deja las del grupo', async () => {
    const user = userEvent.setup();
    const { proposals } = await openWishlist(loaded());
    expect(screen.getByText('Hay 2 propuestas del ejemplo en la wishlist.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quitar el itinerario de ejemplo' }));
    expect(screen.getByText(/Se quitan las 2 propuestas del ejemplo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sí, quitar el ejemplo' }));

    expect(proposals.removeSeed).toHaveBeenCalledWith('g1');
    expect(await screen.findByText('Quitamos 2 propuestas del ejemplo')).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'Propuestas' }));
    expect(list.getByText('La mía')).toBeInTheDocument();
    expect(list.queryByText('Del ejemplo 1')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' }),
    ).toBeInTheDocument();
  });

  it('cancelar no quita nada', async () => {
    const user = userEvent.setup();
    const { proposals } = await openWishlist(loaded());
    await user.click(screen.getByRole('button', { name: 'Quitar el itinerario de ejemplo' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(proposals.removeSeed).not.toHaveBeenCalled();
  });

  it('con una sola, lo dice en singular', async () => {
    const user = userEvent.setup();
    await openWishlist(
      createFakeProposals([
        proposal({ id: 'seed-x', title: 'Sola', source: 'seed', suggestedDay: null, votes: {} }),
      ]),
    );
    expect(screen.getByText('Hay 1 propuesta del ejemplo en la wishlist.')).toBeInTheDocument();
    // Sin día sugerido, solo la etiqueta.
    expect(screen.getByText('Del itinerario de ejemplo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar el itinerario de ejemplo' }));
    await user.click(screen.getByRole('button', { name: 'Sí, quitar el ejemplo' }));
    expect(await screen.findByText('Quitamos 1 propuesta del ejemplo')).toBeInTheDocument();
  });

  it('no tiene violaciones de axe', async () => {
    await openWishlist(loaded());
    expect(await axeViolations()).toEqual([]);
  });
});

describe('en "Por votar"', () => {
  it('la tarjeta también dice que es del ejemplo y su día', async () => {
    const { proposals } = createFakeProposals([
      proposal({
        id: 'seed-d03-x',
        title: 'Fushimi Inari',
        source: 'seed',
        suggestedDay: 3,
        votes: {},
      }),
    ]);
    renderAt('/g/g1/wishlist/vote', { proposals });
    expect(await screen.findByText('Del itinerario de ejemplo · Día 3')).toBeInTheDocument();
  });
});

describe('cargar uno solo', () => {
  it('el aviso va en singular', async () => {
    const user = userEvent.setup();
    const fake = createFakeProposals();
    fake.proposals.loadSeed.mockResolvedValueOnce({
      value: { created: 0, restored: 1 },
      committed: Promise.resolve(),
    });
    await openWishlist(fake);
    await user.click(screen.getByRole('button', { name: 'Cargar el itinerario de ejemplo' }));
    expect(await screen.findByText('Cargamos 1 propuesta del ejemplo')).toBeInTheDocument();
  });
});
