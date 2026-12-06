import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataError, type GroupRepository } from '@data/index';
import { INVALID_CODE_MESSAGE, JOIN_REJECTED_MESSAGE } from '@domain/groups';
import { ANA, createFakeAuth } from '../../test/fakeAuth';
import { createFakeProfiles } from '../../test/fakeProfiles';
import { axeViolations, renderAt } from '../../test/render';
import { JOIN_OFFLINE_MESSAGE, joinErrorMessage } from './joinErrors';
import { CODE_FORMAT_MESSAGE } from './JoinPage';
import { readPendingInvite, savePendingInvite } from './pendingInvite';

/** T-015 · ACC-02.2–02.4, ACC-02.6: unirse al grupo con link o código. */

function fakeGroups(alreadyMember = false) {
  return {
    join: vi.fn<GroupRepository['join']>(() =>
      Promise.resolve({ value: { groupId: 'g1', alreadyMember }, committed: Promise.resolve() }),
    ),
  };
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('unirse con el link', () => {
  it('con sesión y perfil se une sola, recuerda el grupo y entra en él', async () => {
    const groups = fakeGroups();
    const { profiles, store } = createFakeProfiles();
    const { router } = renderAt('/join/K7MPQ2', { groups, profiles });

    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
    expect(groups.join).toHaveBeenCalledTimes(1);
    expect(groups.join).toHaveBeenCalledWith('K7MPQ2', {
      uid: 'ana',
      nickname: 'Ana',
      avatarId: 'sakura',
    });
    expect(store.get('ana')?.activeGroupId).toBe('g1');
    expect(await screen.findByText('¡Te uniste al grupo!')).toBeInTheDocument();
  });

  it('sin sesión pide login y al volver se une sin pedir el código (ACC-02.2)', async () => {
    const groups = fakeGroups();
    const fake = createFakeAuth(null);
    const { router } = renderAt('/join/k7mpq2', { groups, auth: fake.auth });

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(readPendingInvite()).toBe('K7MPQ2');
    expect(groups.join).not.toHaveBeenCalled();

    act(() => fake.emit(ANA));
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
    expect(groups.join).toHaveBeenCalledWith('k7mpq2', expect.objectContaining({ uid: 'ana' }));
    expect(readPendingInvite()).toBeNull();
  });

  it('si el login volvió en otra pestaña, la portada retoma el link pendiente', async () => {
    savePendingInvite('K7MPQ2');
    const groups = fakeGroups();
    const { router } = renderAt('/', { groups });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
    expect(groups.join).toHaveBeenCalledWith('K7MPQ2', expect.anything());
    expect(readPendingInvite()).toBeNull();
  });

  it('el link pendiente gana al grupo recordado (te invitaron a otro)', async () => {
    savePendingInvite('K7MPQ2');
    const { profiles } = createFakeProfiles({
      ana: { nickname: 'Ana', avatarId: 'sakura', activeGroupId: 'viejo' },
    });
    const { router } = renderAt('/', { groups: fakeGroups(), profiles });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
  });

  it('con link pendiente y sin viajero, la portada lleva al Prólogo y de ahí a unirse', async () => {
    savePendingInvite('K7MPQ2');
    const { router } = renderAt('/', {
      groups: fakeGroups(),
      profiles: createFakeProfiles({}).profiles,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'));
    expect(router.state.location.state).toEqual({ from: '/join/K7MPQ2' });
  });

  it('sin perfil, primero el Prólogo', async () => {
    const { router } = renderAt('/join/K7MPQ2', {
      groups: fakeGroups(),
      profiles: createFakeProfiles({}).profiles,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'));
  });

  it('si ya era miembro, entra igual', async () => {
    const { router } = renderAt('/join/K7MPQ2', { groups: fakeGroups(true) });
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
    expect(await screen.findByText('Ya eras parte del grupo')).toBeInTheDocument();
  });
});

describe('errores al unirse', () => {
  it('código inválido o vencido: mensaje genérico, sin link pendiente y deja corregirlo', async () => {
    savePendingInvite('K7MPQ2');
    const groups = fakeGroups();
    groups.join.mockRejectedValueOnce(new DataError('not-found', INVALID_CODE_MESSAGE));
    const { profiles } = createFakeProfiles();
    renderAt('/join/K7MPQ2', { groups, profiles });

    expect(await screen.findByRole('alert')).toHaveTextContent(INVALID_CODE_MESSAGE);
    expect(readPendingInvite()).toBeNull();
    expect(profiles.setActiveGroup).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Código de invitación')).toHaveValue('K7MPQ2');
    expect(screen.getByRole('button', { name: 'Unirme al grupo' })).toBeEnabled();
  });

  it('el servidor la rechaza (código regenerado o grupo lleno): lo dice y no recuerda el grupo', async () => {
    const groups = fakeGroups();
    const committed = Promise.reject(new DataError('permission-denied', JOIN_REJECTED_MESSAGE));
    committed.catch(() => undefined);
    groups.join.mockResolvedValueOnce({
      value: { groupId: 'g1', alreadyMember: false },
      committed,
    });
    const { profiles } = createFakeProfiles();
    const { router } = renderAt('/join/K7MPQ2', { groups, profiles });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pide al organizador un código nuevo',
    );
    expect(profiles.setActiveGroup).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/join/K7MPQ2');
  });

  it('sin conexión avisa sin intentarlo', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const groups = fakeGroups();
    renderAt('/join/K7MPQ2', { groups });
    expect(await screen.findByRole('alert')).toHaveTextContent(JOIN_OFFLINE_MESSAGE);
    expect(groups.join).not.toHaveBeenCalled();
  });
});

describe('unirse con el código a mano', () => {
  it('normaliza lo escrito y se une', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    const { router } = renderAt('/join', { groups });

    await user.type(await screen.findByLabelText('Código de invitación'), ' k7m-pq2 ');
    await user.click(screen.getByRole('button', { name: 'Unirme al grupo' }));
    expect(groups.join).toHaveBeenCalledWith('K7MPQ2', expect.objectContaining({ uid: 'ana' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/home'));
  });

  it('valida el formato sin consultar', async () => {
    const user = userEvent.setup();
    const groups = fakeGroups();
    renderAt('/join', { groups });
    await user.type(await screen.findByLabelText('Código de invitación'), 'ABC');
    await user.click(screen.getByRole('button', { name: 'Unirme al grupo' }));
    expect(screen.getByText(CODE_FORMAT_MESSAGE)).toBeInTheDocument();
    expect(groups.join).not.toHaveBeenCalled();
  });

  it('la portada sin grupo ofrece entrar con código', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/', { groups: fakeGroups() });
    await user.click(await screen.findByRole('link', { name: 'Tengo un código de invitación' }));
    expect(router.state.location.pathname).toBe('/join');
  });

  it('no tiene violaciones de axe', async () => {
    renderAt('/join', { groups: fakeGroups() });
    await screen.findByRole('heading', { name: 'Únete al grupo del viaje' });
    expect(await axeViolations()).toEqual([]);
  });
});

describe('joinErrorMessage', () => {
  it.each<[unknown, string]>([
    [new DataError('not-found', 'x'), INVALID_CODE_MESSAGE],
    [new DataError('invalid-argument', 'Apodo corto.'), 'Apodo corto.'],
    [new DataError('unavailable', 'x'), JOIN_OFFLINE_MESSAGE],
    [new DataError('unknown', 'x'), 'No pudimos unirte al grupo. Vuelve a intentarlo.'],
    [new Error('x'), 'No pudimos unirte al grupo. Vuelve a intentarlo.'],
  ])('%s', (error, message) => {
    expect(joinErrorMessage(error)).toBe(message);
  });
});

describe('link pendiente', () => {
  it('ignora lo que no es un código', () => {
    localStorage.setItem('jq.pendingInvite', 'OLI-01');
    expect(readPendingInvite()).toBeNull();
  });

  it('sobrevive sin localStorage', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('modo privado');
      });
    }
    expect(() => savePendingInvite('K7MPQ2')).not.toThrow();
    expect(readPendingInvite()).toBeNull();
  });
});
