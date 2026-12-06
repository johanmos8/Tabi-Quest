import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataError, type GroupRepository } from '@data/index';
import { CITIES } from '@domain/groups';
import { createFakeProfiles } from '../../test/fakeProfiles';
import { axeViolations, renderAt } from '../../test/render';

/** T-014 · ACC-01: crear el grupo del viaje desde la app. */

function fakeGroups() {
  return {
    create: vi.fn<GroupRepository['create']>(() =>
      Promise.resolve({
        value: { groupId: 'g-nuevo', inviteCode: 'K7MPQ2' },
        committed: Promise.resolve(),
      }),
    ),
  };
}

describe('crear el grupo', () => {
  it('crea el grupo con el perfil como organizador, lo recuerda y entra en él', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    const { profiles, store } = createFakeProfiles();
    const { router } = renderAt('/new-group', { groups, profiles });

    await user.type(await screen.findByLabelText('Nombre del grupo'), '  Japón   2027 ');
    await user.click(screen.getByRole('button', { name: 'Crear el grupo' }));

    expect(groups.create).toHaveBeenCalledWith({
      name: 'Japón 2027',
      creatorUid: 'ana',
      nickname: 'Ana',
      avatarId: 'sakura',
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g-nuevo/home'));
    expect(profiles.setActiveGroup).toHaveBeenCalledWith('ana', 'g-nuevo');
    expect(store.get('ana')?.activeGroupId).toBe('g-nuevo');
    // El código de invitación queda a la vista (compartirlo es T-016).
    expect(await screen.findByText('Código de invitación: K7MPQ2')).toBeInTheDocument();
  });

  it('explica el viaje por defecto: 15 días, ciudades candidatas y yenes', async () => {
    renderAt('/new-group', { groups: fakeGroups() });
    expect(await screen.findByText('15 días')).toBeInTheDocument();
    expect(screen.getByText(CITIES.map((c) => c.label).join(', '))).toBeInTheDocument();
    expect(screen.getByText('yenes')).toBeInTheDocument();
    expect(screen.getByText('entra como organizador.')).toBeInTheDocument();
  });

  it('valida el nombre sin escribir nada', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    renderAt('/new-group', { groups });

    await user.click(await screen.findByRole('button', { name: 'Crear el grupo' }));
    expect(screen.getByText('Escribe un nombre para el grupo.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nombre del grupo'), 'a'.repeat(41));
    await user.click(screen.getByRole('button', { name: 'Crear el grupo' }));
    expect(screen.getByText('Usa máximo 40 caracteres.')).toBeInTheDocument();
    expect(groups.create).not.toHaveBeenCalled();
  });

  it('si falla, lo dice, no recuerda el grupo y deja reintentar', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    groups.create.mockRejectedValueOnce(new DataError('unknown', 'x'));
    const { profiles } = createFakeProfiles();
    renderAt('/new-group', { groups, profiles });

    await user.type(await screen.findByLabelText('Nombre del grupo'), 'Japón 2027');
    await user.click(screen.getByRole('button', { name: 'Crear el grupo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo crear el grupo');
    expect(profiles.setActiveGroup).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Crear el grupo' })).toBeEnabled();
  });

  it('muestra el mensaje del dominio si los datos no son válidos', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    groups.create.mockRejectedValueOnce(
      new DataError('invalid-argument', 'Necesitas iniciar sesión para crear el grupo.'),
    );
    renderAt('/new-group', { groups });
    await user.type(await screen.findByLabelText('Nombre del grupo'), 'Japón 2027');
    await user.click(screen.getByRole('button', { name: 'Crear el grupo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Necesitas iniciar sesión');
  });

  it('sin perfil, primero el Prólogo', async () => {
    const { router } = renderAt('/new-group', { profiles: createFakeProfiles({}).profiles });
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'));
  });

  it('no tiene violaciones de axe', async () => {
    renderAt('/new-group', { groups: fakeGroups() });
    await screen.findByRole('heading', { name: 'Crea el grupo del viaje' });
    expect(await axeViolations()).toEqual([]);
  });
});

describe('portada con grupo', () => {
  it('entra directo al grupo recordado', async () => {
    const { profiles } = createFakeProfiles({
      ana: { nickname: 'Ana', avatarId: 'sakura', activeGroupId: 'g1' },
    });
    const { router } = renderAt('/', { profiles });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
  });
});
