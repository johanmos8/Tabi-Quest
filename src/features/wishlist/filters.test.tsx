import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createFakeProposals, proposal } from '../../test/fakeProposals';
import { axeViolations, renderAt } from '../../test/render';

/** T-024 · PLAN-05: filtros combinables y orden. El grupo es Ana y Beto (fakeGroups). */

function seed() {
  return createFakeProposals([
    proposal({
      id: 'a',
      title: 'Ramen Kioto',
      cityId: 'kyoto',
      category: 'food',
      costJpy: 1200,
      createdAt: 10,
      votes: { ana: 1 },
    }),
    proposal({
      id: 'b',
      title: 'Templo Kioto',
      cityId: 'kyoto',
      category: 'temple',
      costJpy: 500,
      createdAt: 20,
      authorId: 'beto',
      votes: { beto: 1 },
    }),
    proposal({
      id: 'c',
      title: 'Ramen Osaka',
      cityId: 'osaka',
      category: 'food',
      createdAt: 30,
      votes: { ana: 1, beto: 0 },
    }),
    proposal({
      id: 'd',
      title: 'Aprobada',
      cityId: 'kyoto',
      category: 'food',
      costJpy: 3000,
      createdAt: 5,
      authorId: 'beto',
      votes: { ana: 1, beto: 1 },
    }),
  ]);
}

async function open(path = '/g/g1/wishlist') {
  const result = renderAt(path, { proposals: seed().proposals });
  await screen.findByRole('list', { name: 'Propuestas' });
  return result;
}

async function titles(): Promise<string[]> {
  const list = await screen.findByRole('list', { name: 'Propuestas' });
  return Array.from(list.children).map(
    (li) => within(li as HTMLElement).getByRole('heading').textContent ?? '',
  );
}

const group = (name: string) => within(screen.getByRole('group', { name }));

describe('filtros (PLAN-05.1)', () => {
  it('Kioto + Comida: combina los dos y lo deja en la URL', async () => {
    const user = userEvent.setup();
    const { router } = await open();
    await user.click(screen.getByText('Filtros y orden'));
    await user.click(group('Ciudad').getByRole('radio', { name: 'Kioto' }));
    await user.click(group('Categoría').getByRole('radio', { name: 'Comida' }));

    expect(await titles()).toEqual(['Aprobada', 'Ramen Kioto']);
    expect(screen.getByRole('status')).toHaveTextContent('2 de 4 propuestas');
    expect(screen.getByText('(2 activos)')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?ciudad=kyoto&categoria=food');
  });

  it('llegando con filtros en la URL, ya vienen puestos', async () => {
    await open('/g/g1/wishlist?ciudad=kyoto&categoria=food');
    expect(await titles()).toEqual(['Aprobada', 'Ramen Kioto']);
    expect(group('Ciudad').getByRole('radio', { name: 'Kioto' })).toBeChecked();
  });

  it('por estado: cada propuesta muestra el suyo', async () => {
    await open('/g/g1/wishlist?estado=approved');
    expect(await titles()).toEqual(['Aprobada']);
    const [item] = Array.from(screen.getByRole('list', { name: 'Propuestas' }).children);
    expect(item).toHaveTextContent('Aprobada');
  });

  it('las abiertas llevan su etiqueta', async () => {
    await open('/g/g1/wishlist?estado=open');
    expect(await titles()).toEqual(['Ramen Kioto', 'Templo Kioto']);
    const list = within(screen.getByRole('list', { name: 'Propuestas' }));
    expect(list.getAllByText('Abierta')).toHaveLength(2);
  });

  it('por autor, con los apodos del grupo', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByText('Filtros y orden'));
    await user.click(group('Quién la propuso').getByRole('radio', { name: 'Beto' }));
    expect((await titles()).sort()).toEqual(['Aprobada', 'Templo Kioto']);
  });

  it('sin resultados lo dice y deja quitar los filtros (sin perder el orden)', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/g/g1/wishlist?ciudad=nara&orden=cost', {
      proposals: seed().proposals,
    });
    expect(await screen.findByText('Ninguna propuesta con estos filtros')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Quitar filtros' })[0]!);
    expect(await titles()).toHaveLength(4);
    expect(router.state.location.search).toBe('?orden=cost');
  });

  it('volver a "Todas" quita ese filtro', async () => {
    const user = userEvent.setup();
    const { router } = await open('/g/g1/wishlist?ciudad=kyoto');
    await user.click(group('Ciudad').getByRole('radio', { name: 'Todas' }));
    expect(await titles()).toHaveLength(4);
    expect(router.state.location.search).toBe('');
  });

  it('lo que no se reconoce en la URL se ignora', async () => {
    await open('/g/g1/wishlist?categoria=pikachu&estado=raro&orden=azar');
    expect(await titles()).toHaveLength(4);
  });
});

describe('orden (PLAN-05.2)', () => {
  it('por defecto, puntaje; luego costo y más nuevas', async () => {
    const user = userEvent.setup();
    await open();
    expect(await titles()).toEqual(['Aprobada', 'Ramen Kioto', 'Templo Kioto', 'Ramen Osaka']);

    await user.click(screen.getByText('Filtros y orden'));
    await user.click(group('Ordenar por').getByRole('radio', { name: 'Costo' }));
    expect(await titles()).toEqual(['Templo Kioto', 'Ramen Kioto', 'Aprobada', 'Ramen Osaka']);

    await user.click(group('Ordenar por').getByRole('radio', { name: 'Más nuevas' }));
    expect(await titles()).toEqual(['Ramen Osaka', 'Templo Kioto', 'Ramen Kioto', 'Aprobada']);
  });

  it('no tiene violaciones de axe con el panel abierto', async () => {
    await open('/g/g1/wishlist?ciudad=kyoto');
    expect(await axeViolations()).toEqual([]);
  });
});
