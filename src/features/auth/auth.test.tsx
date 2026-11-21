import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '@data/index';
import { INVALID_EMAIL_MESSAGE, INVALID_LINK_MESSAGE } from '@domain/auth';
import { ANA, createFakeAuth, FAKE_LINK } from '../../test/fakeAuth';
import { axeViolations, renderAt } from '../../test/render';
import { loginErrorMessage } from './loginErrors';

/** T-012 · ACC-03.1, ACC-03.2, ADR-003, design §4.2. */
const PENDING = 'jq.emailForSignIn';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('rutas protegidas', () => {
  it('sin sesión, una pantalla del grupo manda al login y vuelve ahí al entrar', async () => {
    const { auth, emit } = createFakeAuth(null);
    const { router } = renderAt('/g/g1/wishlist', { auth });

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    act(() => emit(ANA));
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/wishlist'));
  });

  it('mientras Firebase no responde muestra "Cargando", sin mandar al login', () => {
    const { auth } = createFakeAuth('loading');
    const { router } = renderAt('/g/g1/home', { auth });
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/g/g1/home');
  });

  it('con sesión, entrar a /login lleva al inicio', async () => {
    const { router } = renderAt('/login');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText(ANA.email!)).toBeInTheDocument();
  });
});

describe('login con enlace por correo', () => {
  it('valida el correo, envía el enlace y recuerda a qué correo', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(null);
    renderAt('/login', { auth });

    const email = await screen.findByLabelText('Correo');
    await user.type(email, 'ana@gmail');
    await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID_EMAIL_MESSAGE);
    expect(auth.sendEmailLink).not.toHaveBeenCalled();

    await user.clear(email);
    await user.type(email, ' Ana@Gmail.com ');
    await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));

    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument();
    expect(auth.sendEmailLink).toHaveBeenCalledWith('ana@gmail.com', `${location.origin}/login`);
    expect(localStorage.getItem(PENDING)).toBe('ana@gmail.com');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('pegar el enlace (PWA en iPhone) completa el login y entra', async () => {
    const user = userEvent.setup();
    localStorage.setItem(PENDING, 'ana@gmail.com');
    const { auth } = createFakeAuth(null);
    const { router } = renderAt('/login', { auth });

    const field = await screen.findByLabelText('Pega aquí el enlace que te llegó');
    await user.type(field, 'no tengo nada');
    await user.click(screen.getByRole('button', { name: 'Entrar con el enlace' }));
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID_LINK_MESSAGE);

    await user.clear(field);
    await user.type(field, `Entra aquí: ${FAKE_LINK}.`);
    await user.click(screen.getByRole('button', { name: 'Entrar con el enlace' }));

    expect(auth.completeEmailLink).toHaveBeenCalledWith('ana@gmail.com', FAKE_LINK);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(localStorage.getItem(PENDING)).toBeNull();
  });

  it('un enlace https que no es de inicio de sesión se rechaza sin intentar entrar', async () => {
    const user = userEvent.setup();
    localStorage.setItem(PENDING, 'ana@gmail.com');
    const { auth } = createFakeAuth(null);
    renderAt('/login', { auth });

    await user.type(
      await screen.findByLabelText('Pega aquí el enlace que te llegó'),
      'https://maps.app.goo.gl/abc',
    );
    await user.click(screen.getByRole('button', { name: 'Entrar con el enlace' }));
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID_LINK_MESSAGE);
    expect(auth.completeEmailLink).not.toHaveBeenCalled();
  });

  it('abrir el enlace en el mismo navegador entra sin pedir nada', async () => {
    localStorage.setItem(PENDING, 'ana@gmail.com');
    const { auth } = createFakeAuth(null);
    const { router } = renderAt('/login?mode=signIn&oobCode=abc', { auth });

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(auth.completeEmailLink).toHaveBeenCalledOnce();
    expect(auth.completeEmailLink).toHaveBeenCalledWith(
      'ana@gmail.com',
      `${location.origin}/login?mode=signIn&oobCode=abc`,
    );
  });

  it('abrirlo en otro navegador (Safari en vez de la PWA) pide confirmar el correo', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(null);
    const { router } = renderAt('/login?mode=signIn&oobCode=abc', { auth });

    expect(await screen.findByText(/escribe el correo al que te llegó/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Correo'), 'beto@icloud.com');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(auth.completeEmailLink).toHaveBeenCalledWith(
      'beto@icloud.com',
      `${location.origin}/login?mode=signIn&oobCode=abc`,
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('un enlace vencido o usado explica qué hacer y deja pedir otro', async () => {
    const user = userEvent.setup();
    localStorage.setItem(PENDING, 'ana@gmail.com');
    const { auth } = createFakeAuth(null);
    auth.completeEmailLink.mockRejectedValueOnce(new DataError('invalid-argument', 'expired'));
    renderAt('/login?mode=signIn&oobCode=viejo', { auth });

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace venció, ya se usó');
    await user.click(screen.getByRole('button', { name: 'Usar otro correo o Google' }));
    expect(screen.getByRole('button', { name: 'Enviarme el enlace' })).toBeInTheDocument();
    expect(localStorage.getItem(PENDING)).toBeNull();
  });

  it('si falla el envío, lo dice y se queda en el formulario', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(null);
    auth.sendEmailLink.mockRejectedValueOnce(new DataError('unavailable', 'offline'));
    renderAt('/login', { auth });

    await user.type(await screen.findByLabelText('Correo'), 'ana@gmail.com');
    await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(localStorage.getItem(PENDING)).toBeNull();
  });
});

describe('login con Google', () => {
  it('el botón inicia la redirección', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(null);
    renderAt('/login', { auth });
    await user.click(await screen.findByRole('button', { name: 'Entrar con Google' }));
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce();
  });

  it('un error al volver de Google se muestra en el login', async () => {
    const { auth, fail } = createFakeAuth(null);
    renderAt('/login', { auth });
    await screen.findByRole('heading', { name: 'Entrar' });
    act(() => fail(new DataError('permission-denied', 'unauthorized-domain')));
    expect(screen.getByRole('alert')).toHaveTextContent('no está disponible ahora');
  });
});

describe('cerrar sesión (design §4.2)', () => {
  it('desde Más: cierra la sesión y recarga la app', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth();
    const onSignedOut = vi.fn();
    localStorage.setItem(PENDING, 'ana@gmail.com');
    renderAt('/g/g1/more', { auth, onSignedOut });

    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(onSignedOut).toHaveBeenCalledOnce();
    expect(localStorage.getItem(PENDING)).toBeNull();
  });

  it('sin conexión no se permite, para no perder cambios sin subir', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderAt('/');
    expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeDisabled();
    expect(screen.getByText(/Conéctate para cerrar sesión/)).toBeInTheDocument();
  });

  it('si falla, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth();
    auth.signOut.mockRejectedValueOnce(new DataError('unknown', 'x'));
    const onSignedOut = vi.fn();
    renderAt('/', { auth, onSignedOut });

    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByText(/No se pudo cerrar la sesión/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeEnabled();
    expect(onSignedOut).not.toHaveBeenCalled();
  });
});

describe('accesibilidad y textos', () => {
  it('el login no tiene violaciones de axe en ningún paso', async () => {
    const { auth } = createFakeAuth(null);
    renderAt('/login', { auth });
    await screen.findByRole('heading', { name: 'Entrar' });
    expect(await axeViolations()).toEqual([]);
  });

  it('la portada sin sesión ofrece "Entrar"', async () => {
    const { auth } = createFakeAuth(null);
    renderAt('/', { auth });
    expect(await screen.findByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
  });

  it.each([
    ['google', 'unknown', 'No se pudo entrar con Google'],
    ['send', 'unknown', 'No se pudo enviar el enlace'],
    ['send', 'invalid-argument', INVALID_EMAIL_MESSAGE],
    ['complete', 'unknown', 'No se pudo entrar con ese enlace'],
    ['complete', 'resource-exhausted', 'demasiados intentos'],
  ] as const)('mensaje de error para %s con %s', (action, code, expected) => {
    expect(loginErrorMessage(action, new DataError(code, 'x'))).toContain(expected);
  });

  it('un error que no es DataError usa el mensaje genérico', () => {
    expect(loginErrorMessage('google', new Error('x'))).toContain('No se pudo entrar con Google');
  });
});
