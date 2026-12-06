import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '@data/index';
import { createFakeGroups, GROUP } from '../../test/fakeGroups';
import { axeViolations, renderAt } from '../../test/render';
import { COPY_FAILED_MESSAGE, REGENERATE_FAILED_MESSAGE } from './invite';

/** T-016 · ACC-02.1, ACC-02.5: compartir y regenerar la invitación, en Más. */

const LINK = `${window.location.origin}/join/K7MPQ2`;

function stubShare(impl?: (data: ShareData) => Promise<void>) {
  const share = vi.fn(impl ?? (() => Promise.resolve()));
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  return share;
}

function stubClipboard(impl?: (text: string) => Promise<void>) {
  const writeText = vi.fn(impl ?? (() => Promise.resolve()));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

async function openMore(options: Parameters<typeof renderAt>[1] = {}) {
  const result = renderAt('/g/g1/more', options);
  await screen.findByRole('heading', { name: 'Los 6 a Japón' });
  return result;
}

describe('compartir la invitación', () => {
  it('muestra el código, el link y los miembros', async () => {
    await openMore();
    expect(screen.getByText('K7MPQ2')).toBeInTheDocument();
    expect(screen.getByText(LINK)).toBeInTheDocument();
    expect(screen.getByText('2 viajeros · hasta 12')).toBeInTheDocument();
    const members = within(screen.getByRole('list', { name: 'Miembros' }));
    expect(members.getByText('Ana')).toBeInTheDocument();
    expect(members.getByText('Beto')).toBeInTheDocument();
    expect(members.getByText('Organizador')).toBeInTheDocument();
  });

  it('con el menú nativo comparte el mensaje listo para WhatsApp', async () => {
    const share = stubShare();
    const user = userEvent.setup();
    await openMore();
    await user.click(screen.getByRole('button', { name: 'Compartir invitación' }));
    const data = share.mock.calls[0]![0];
    expect(data.title).toBe('Únete a «Los 6 a Japón»');
    expect(data.text).toContain(LINK);
    expect(data.text).toContain('código K7MPQ2');
  });

  it('cerrar el menú de compartir no copia nada', async () => {
    stubShare(() => Promise.reject(new DOMException('cancelado', 'AbortError')));
    const user = userEvent.setup();
    await openMore();
    const writeText = stubClipboard();
    await user.click(screen.getByRole('button', { name: 'Compartir invitación' }));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('si compartir falla, copia el mensaje', async () => {
    stubShare(() => Promise.reject(new Error('no permitido')));
    const user = userEvent.setup();
    await openMore();
    const writeText = stubClipboard();
    await user.click(screen.getByRole('button', { name: 'Compartir invitación' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(LINK));
    expect(await screen.findByText('Mensaje copiado: pégalo en WhatsApp')).toBeInTheDocument();
  });

  it('sin menú nativo ofrece copiar el mensaje', async () => {
    const user = userEvent.setup();
    await openMore();
    const writeText = stubClipboard();
    await user.click(screen.getByRole('button', { name: 'Copiar mensaje para WhatsApp' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('«Los 6 a Japón»'));
  });

  it('copiar link copia solo el link', async () => {
    const user = userEvent.setup();
    await openMore();
    const writeText = stubClipboard();
    await user.click(screen.getByRole('button', { name: 'Copiar link' }));
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(await screen.findByText('Link copiado')).toBeInTheDocument();
  });

  it('si no se puede copiar, explica cómo hacerlo a mano', async () => {
    const user = userEvent.setup();
    await openMore();
    stubClipboard(() => Promise.reject(new Error('sin permiso')));
    await user.click(screen.getByRole('button', { name: 'Copiar link' }));
    expect(await screen.findByText(COPY_FAILED_MESSAGE)).toBeInTheDocument();
  });

  it('no tiene violaciones de axe', async () => {
    await openMore();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('regenerar el código', () => {
  it('el organizador confirma y ve el código nuevo', async () => {
    const user = userEvent.setup();
    const { groups } = createFakeGroups();
    await openMore({ groups });

    await user.click(screen.getByRole('button', { name: 'Generar código nuevo' }));
    expect(screen.getByText(/dejarán de servir al instante/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sí, generar uno nuevo' }));

    expect(groups.regenerateInviteCode).toHaveBeenCalledWith('g1');
    expect(await screen.findByText('Código nuevo: W8XYZ3')).toBeInTheDocument();
    expect(screen.getByText(`${window.location.origin}/join/W8XYZ3`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generar código nuevo' })).toBeInTheDocument();
  });

  it('cancelar no regenera', async () => {
    const user = userEvent.setup();
    const { groups } = createFakeGroups();
    await openMore({ groups });
    await user.click(screen.getByRole('button', { name: 'Generar código nuevo' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(groups.regenerateInviteCode).not.toHaveBeenCalled();
  });

  it('si falla, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const { groups } = createFakeGroups();
    groups.regenerateInviteCode.mockRejectedValueOnce(new DataError('unavailable', 'x'));
    await openMore({ groups });
    await user.click(screen.getByRole('button', { name: 'Generar código nuevo' }));
    await user.click(screen.getByRole('button', { name: 'Sí, generar uno nuevo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(REGENERATE_FAILED_MESSAGE);
    expect(screen.getByRole('button', { name: 'Sí, generar uno nuevo' })).toBeEnabled();
  });

  it('sin conexión el botón queda desactivado', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await openMore();
    expect(screen.getByRole('button', { name: 'Generar código nuevo' })).toBeDisabled();
    expect(
      screen.getByText('Necesitas conexión para generar un código nuevo.'),
    ).toBeInTheDocument();
  });

  it('un miembro no ve la opción', async () => {
    const { groups } = createFakeGroups({ ...GROUP, ownerIds: ['beto'] });
    await openMore({ groups });
    expect(screen.queryByRole('button', { name: 'Generar código nuevo' })).not.toBeInTheDocument();
  });
});

describe('estados del grupo', () => {
  it('si no eres miembro, lo dice', async () => {
    const { groups } = createFakeGroups();
    groups.subscribe.mockImplementation((_id, cb) => {
      cb.error?.(new DataError('permission-denied', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/more', { groups });
    expect(await screen.findByRole('alert')).toHaveTextContent('No eres parte de este grupo');
  });

  it('si el grupo no existe, pide revisar la conexión', async () => {
    const { groups } = createFakeGroups(null);
    renderAt('/g/g1/more', { groups });
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el grupo');
  });

  it('mientras carga, lo avisa', async () => {
    const { groups } = createFakeGroups();
    groups.subscribe.mockImplementation(() => () => undefined);
    renderAt('/g/g1/more', { groups });
    expect(await screen.findByText('Cargando el grupo…')).toBeInTheDocument();
  });

  it('un avatar que no es de la app se muestra como círculo vacío', async () => {
    const { groups } = createFakeGroups(GROUP, [
      {
        uid: 'x',
        role: 'member',
        nickname: 'Viejo',
        avatarId: 'zorro-1',
        status: 'active',
        joinedAt: 0,
      },
    ]);
    await openMore({ groups });
    expect(screen.getByText('1 viajero · hasta 12')).toBeInTheDocument();
    expect(screen.getByText('Viejo')).toBeInTheDocument();
  });
});
