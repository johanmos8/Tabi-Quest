import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataError } from '@data/index';
import { AVATARS, CHOOSE_AVATAR_MESSAGE } from '@domain/profile';
import { createFakeAuth } from '../../test/fakeAuth';
import { createFakeProfiles } from '../../test/fakeProfiles';
import { axeViolations, renderAt } from '../../test/render';

/** T-013 · ACC-03.3: el Prólogo pide apodo y avatar antes de entrar al grupo. */

describe('Prólogo', () => {
  it('sin perfil, una pantalla del grupo manda al Prólogo y, al guardar, vuelve ahí', async () => {
    const user = userEvent.setup();
    const { profiles, store } = createFakeProfiles({});
    const { router } = renderAt('/g/g1/wishlist', { profiles });

    expect(await screen.findByRole('heading', { name: 'Crea tu viajero' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/onboarding');

    // El apodo viene sugerido desde la cuenta (Ana, de "Ana" en Google).
    expect(screen.getByLabelText('Apodo')).toHaveValue('Ana');
    await user.click(screen.getByRole('radio', { name: 'Olas' }));
    await user.click(screen.getByRole('button', { name: 'Empezar el viaje' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/wishlist'));
    expect(store.get('ana')).toEqual({ nickname: 'Ana', avatarId: 'nami', activeGroupId: null });
    expect(profiles.save).toHaveBeenCalledWith('ana', { nickname: 'Ana', avatarId: 'nami' });
  });

  it('valida el apodo y exige elegir avatar, sin guardar', async () => {
    const user = userEvent.setup();
    const { profiles } = createFakeProfiles({});
    renderAt('/onboarding', { profiles });

    const nickname = await screen.findByLabelText('Apodo');
    await user.clear(nickname);
    await user.type(nickname, 'A');
    await user.click(screen.getByRole('button', { name: 'Empezar el viaje' }));

    expect(screen.getByText('Usa al menos 2 caracteres.')).toBeInTheDocument();
    expect(screen.getByText(CHOOSE_AVATAR_MESSAGE)).toBeInTheDocument();
    expect(nickname).toHaveAttribute('aria-invalid', 'true');
    expect(profiles.save).not.toHaveBeenCalled();
  });

  it('muestra los 12 avatares como radios con nombre', async () => {
    renderAt('/onboarding', { profiles: createFakeProfiles({}).profiles });
    const group = await screen.findByRole('group', { name: 'Elige tu avatar' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(12);
    for (const { label } of AVATARS) {
      expect(within(group).getByRole('radio', { name: label })).toBeInTheDocument();
    }
  });

  it('sin nombre de Google sugiere el apodo desde el correo', async () => {
    const { auth } = createFakeAuth({ uid: 'beto', email: 'beto.r@icloud.com', displayName: null });
    renderAt('/onboarding', { auth, profiles: createFakeProfiles({}).profiles });
    expect(await screen.findByLabelText('Apodo')).toHaveValue('Beto');
  });

  it('si falla el guardado, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const { profiles } = createFakeProfiles({});
    profiles.save.mockRejectedValueOnce(new DataError('unknown', 'x'));
    renderAt('/onboarding', { profiles });

    await user.click(await screen.findByRole('radio', { name: 'Estrella' }));
    await user.click(screen.getByRole('button', { name: 'Empezar el viaje' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar tu perfil');
    expect(screen.getByRole('button', { name: 'Empezar el viaje' })).toBeEnabled();
  });

  it('con perfil, el Prólogo no se repite', async () => {
    const { router } = renderAt('/onboarding');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('no tiene violaciones de axe', async () => {
    renderAt('/onboarding', { profiles: createFakeProfiles({}).profiles });
    await screen.findByRole('heading', { name: 'Crea tu viajero' });
    expect(await axeViolations()).toEqual([]);
  });
});

describe('guardia de perfil', () => {
  it('mientras carga el perfil muestra "Cargando"', () => {
    const { profiles } = createFakeProfiles({});
    profiles.subscribe.mockImplementationOnce(() => () => undefined);
    renderAt('/g/g1/home', { profiles });
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument();
  });

  it('si el perfil no carga, ofrece reintentar', async () => {
    const { profiles } = createFakeProfiles({});
    profiles.subscribe.mockImplementationOnce((_uid, callbacks) => {
      callbacks.error?.(new DataError('permission-denied', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/home', { profiles });
    expect(await screen.findByText('No pudimos cargar tu perfil')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('al cambiar de usuario, espera el perfil del nuevo', async () => {
    const { auth, emit } = createFakeAuth();
    const { profiles } = createFakeProfiles({ ana: { nickname: 'Ana', avatarId: 'sol' } });
    const { router } = renderAt('/g/g1/home', { auth, profiles });
    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument();

    act(() => emit({ uid: 'beto', email: 'beto@gmail.com', displayName: null }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'));
  });
});

describe('portada', () => {
  it('con perfil muestra avatar y apodo', async () => {
    renderAt('/');
    expect(await screen.findByRole('img', { name: 'Flor de cerezo' })).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear el grupo del viaje' })).toBeInTheDocument();
  });

  it('sin perfil invita a crear el viajero', async () => {
    renderAt('/', { profiles: createFakeProfiles({}).profiles });
    expect(await screen.findByRole('link', { name: 'Crea tu viajero' })).toHaveAttribute(
      'href',
      '/onboarding',
    );
  });
});
