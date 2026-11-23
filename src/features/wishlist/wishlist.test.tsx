import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/index';
import { createFakeGroups, GROUP } from '../../test/fakeGroups';
import { createFakeProposals, createFakeRates, proposal, RATES } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';
import { COST_FORMAT_MESSAGE, NO_RATE_HINT } from './NewProposalPage';

/** T-020 · PLAN-01.1–01.3, 01.5, 01.6: proponer con el mínimo esfuerzo. */

async function openForm(options: Parameters<typeof renderAt>[1] = {}) {
  const result = renderAt('/g/g1/wishlist/new', options);
  await screen.findByRole('heading', { name: 'Nueva propuesta' });
  return result;
}

/** Las propuestas (primer nivel de la lista; dentro hay otra lista con quién votó). */
async function proposalItems(): Promise<HTMLElement[]> {
  const list = await screen.findByRole('list', { name: 'Propuestas' });
  return Array.from(list.children) as HTMLElement[];
}

const proponer = () => screen.getAllByRole('button', { name: 'Proponer' })[0]!;

describe('nueva propuesta', () => {
  it('lo mínimo en 3 interacciones: título, categoría y Proponer (PLAN-01.6)', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    const { router } = await openForm({ proposals });

    await user.type(screen.getByLabelText('¿Qué propones?'), 'Fushimi Inari al amanecer');
    await user.click(screen.getByRole('radio', { name: 'Templo o santuario' }));
    await user.click(proponer());

    expect(proposals.create).toHaveBeenCalledWith('g1', 'ana', {
      title: 'Fushimi Inari al amanecer',
      category: 'temple',
      cityId: 'tbd',
      costJpy: null,
      link: null,
      note: null,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/wishlist'));
    expect(await screen.findByText('Propuesta creada')).toBeInTheDocument();
    const [item] = await proposalItems();
    if (!item) throw new Error('sin propuestas');
    expect(item).toHaveTextContent('Fushimi Inari al amanecer');
    expect(item).toHaveTextContent('Templo o santuario · Por definir');
    expect(item).toHaveTextContent('Puntaje +1');
    expect(within(item).getByRole('button', { name: /^Quiero/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ofrece las 10 categorías y la ciudad empieza en "Por definir" (PLAN-01.2, 01.3)', async () => {
    await openForm();
    const categories = screen.getByRole('group', { name: 'Categoría' });
    expect(within(categories).getAllByRole('radio')).toHaveLength(10);
    expect(screen.getByRole('radio', { name: 'Por definir' })).toBeChecked();
  });

  it('sin título ni categoría, marca los dos campos y no guarda', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    await openForm({ proposals });
    await user.click(proponer());
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa los campos marcados.');
    expect(screen.getByText(/Escribe un título/)).toBeInTheDocument();
    expect(screen.getByText('Elige una categoría.')).toBeInTheDocument();
    expect(proposals.create).not.toHaveBeenCalled();
  });

  it('con todos los campos: ciudad, costo en yenes, link y nota', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    await openForm({ proposals, rates: createFakeRates(RATES).rates });

    await user.type(screen.getByLabelText('¿Qué propones?'), 'Ramen Ichiran');
    await user.click(screen.getByRole('radio', { name: 'Comida' }));
    await user.click(screen.getByRole('radio', { name: 'Osaka' }));
    await user.type(screen.getByLabelText('Costo estimado por persona'), '1.500');
    expect(screen.getByText('≈ COP 40.500.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Link'), 'https://maps.app.goo.gl/abc');
    await user.type(screen.getByLabelText('Nota'), 'Abre 24 h');
    await user.click(proponer());

    expect(proposals.create).toHaveBeenCalledWith('g1', 'ana', {
      title: 'Ramen Ichiran',
      category: 'food',
      cityId: 'osaka',
      costJpy: 1500,
      link: 'https://maps.app.goo.gl/abc',
      note: 'Abre 24 h',
    });
  });

  it('el costo en pesos o dólares se guarda en yenes (PLAN-01.5)', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    await openForm({ proposals, rates: createFakeRates(RATES).rates });

    await user.type(screen.getByLabelText('¿Qué propones?'), 'TeamLab');
    await user.click(screen.getByRole('radio', { name: 'Experiencia' }));
    await user.click(screen.getByRole('radio', { name: 'COP' }));
    await user.type(screen.getByLabelText('Costo estimado por persona'), '135.000');
    expect(screen.getByText('Se guarda como ¥5.000.')).toBeInTheDocument();
    await user.click(proponer());
    expect(proposals.create.mock.calls[0]![2].costJpy).toBe(5000);

    await user.click(await screen.findByRole('link', { name: 'Nueva propuesta' }));
    await user.type(await screen.findByLabelText('¿Qué propones?'), 'Shibuya Sky');
    await user.click(screen.getByRole('radio', { name: 'Lugar y turismo' }));
    await user.click(screen.getByRole('radio', { name: 'USD' }));
    await user.type(screen.getByLabelText('Costo estimado por persona'), '13,40');
    await user.click(proponer());
    expect(proposals.create.mock.calls[1]![2].costJpy).toBe(2000);
  });

  it('sin tasa de cambio solo deja yenes', async () => {
    await openForm();
    expect(screen.getByRole('radio', { name: 'COP' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'USD' })).toBeDisabled();
    expect(screen.getByText(NO_RATE_HINT)).toBeInTheDocument();
  });

  it('con la tasa manual del organizador también convierte (PRES-05.4)', async () => {
    const { groups } = createFakeGroups({
      ...GROUP,
      trip: { ...GROUP.trip, planningRate: { jpyToCop: 30, jpyToUsd: 0.007 } },
    });
    await openForm({ groups });
    expect(screen.getByRole('radio', { name: 'COP' })).toBeEnabled();
  });

  it('un costo que no se entiende se marca', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    await openForm({ proposals });
    await user.type(screen.getByLabelText('¿Qué propones?'), 'Algo');
    await user.click(screen.getByRole('radio', { name: 'Otro' }));
    await user.type(screen.getByLabelText('Costo estimado por persona'), 'mucho');
    await user.click(proponer());
    expect(screen.getByText(COST_FORMAT_MESSAGE)).toBeInTheDocument();
    expect(proposals.create).not.toHaveBeenCalled();
  });

  it('un link que no es web se marca', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    await openForm({ proposals });
    await user.type(screen.getByLabelText('¿Qué propones?'), 'Algo');
    await user.click(screen.getByRole('radio', { name: 'Otro' }));
    await user.type(screen.getByLabelText('Link'), 'maps');
    await user.click(proponer());
    expect(screen.getByText('Pega un link que empiece con https://')).toBeInTheDocument();
    expect(proposals.create).not.toHaveBeenCalled();
  });

  it('si no se puede guardar, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    proposals.create.mockRejectedValueOnce(new DataError('unknown', 'x'));
    await openForm({ proposals });
    await user.type(screen.getByLabelText('¿Qué propones?'), 'Algo');
    await user.click(screen.getByRole('radio', { name: 'Otro' }));
    await user.click(proponer());
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar la propuesta');
    expect(proponer()).toBeEnabled();
  });

  it('un rechazo de validación muestra el mensaje del dominio', async () => {
    const user = userEvent.setup();
    const { proposals } = createFakeProposals();
    proposals.create.mockRejectedValueOnce(new DataError('invalid-argument', 'Título inválido.'));
    await openForm({ proposals });
    await user.type(screen.getByLabelText('¿Qué propones?'), 'Algo');
    await user.click(screen.getByRole('radio', { name: 'Otro' }));
    await user.click(proponer());
    expect(await screen.findByRole('alert')).toHaveTextContent('Título inválido.');
  });

  it('Cancelar vuelve a la wishlist', async () => {
    const user = userEvent.setup();
    const { router } = await openForm();
    await user.click(screen.getByRole('link', { name: 'Cancelar' }));
    expect(router.state.location.pathname).toBe('/g/g1/wishlist');
  });

  it('no tiene violaciones de axe', async () => {
    await openForm();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('wishlist', () => {
  it('sin propuestas invita a proponer la primera', async () => {
    renderAt('/g/g1/wishlist');
    expect(await screen.findByText('Propón el primer lugar')).toBeInTheDocument();
  });

  it('lista las propuestas, las más nuevas primero, con costo en yenes y pesos', async () => {
    const { proposals } = createFakeProposals([
      proposal({ id: 'a', title: 'Antigua', createdAt: 1 }),
      proposal({
        id: 'b',
        title: 'Nueva',
        category: 'food',
        cityId: 'kyoto',
        costJpy: 1000,
        votes: { ana: 1, beto: 1, carla: -1 },
        createdAt: 2,
      }),
    ]);
    renderAt('/g/g1/wishlist', { proposals, rates: createFakeRates(RATES).rates });
    const items = await proposalItems();
    expect(screen.getByText('2 propuestas')).toBeInTheDocument();
    expect(items[0]).toHaveTextContent('Nueva');
    expect(items[0]).toHaveTextContent('Comida · Kioto');
    expect(items[0]).toHaveTextContent('¥1.000 ≈ COP 27.000');
    // Carla ya no es del grupo: su voto no cuenta (tallyVotes).
    expect(items[0]).toHaveTextContent('Puntaje +2 · 2 de 2 votaron');
    expect(items[1]).toHaveTextContent('Antigua');
  });

  it('si falla la carga, lo dice', async () => {
    const { proposals } = createFakeProposals();
    proposals.subscribe.mockImplementation((_g, cb) => {
      cb.error?.(new DataError('permission-denied', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/wishlist', { proposals });
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las propuestas');
  });

  it('mientras carga, lo avisa', async () => {
    const { proposals } = createFakeProposals();
    proposals.subscribe.mockImplementation(() => () => undefined);
    renderAt('/g/g1/wishlist', { proposals });
    expect(await screen.findByText('Cargando propuestas…')).toBeInTheDocument();
  });

  it('la lista no tiene violaciones de axe', async () => {
    const { proposals } = createFakeProposals([proposal({ id: 'a', title: 'Templo' })]);
    renderAt('/g/g1/wishlist', { proposals });
    await screen.findByRole('list', { name: 'Propuestas' });
    expect(await axeViolations()).toEqual([]);
  });
});
