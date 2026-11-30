import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataError } from '@data/index';
import { createFakeDecisions, decision } from '../../test/fakeDecisions';
import { createFakeGroups, GROUP } from '../../test/fakeGroups';
import { axeViolations, renderAt } from '../../test/render';
import { defaultClosing, fromLocalInput, toLocalInput } from './closingTime';
import { DECISION_VOTE_FAILED_MESSAGE, KEEP_ONE_OPTION_MESSAGE } from './messages';

/** T-030 · PLAN-08.1, 08.2. El grupo es Ana (con la sesión) y Beto. */
const option = (name: RegExp) => screen.findByRole('button', { name });

describe('fecha de cierre', () => {
  it('ida y vuelta en hora local, y vacía es inválida', () => {
    const ms = new Date(2026, 11, 8, 20, 5).getTime();
    expect(toLocalInput(ms)).toBe('2026-12-08T20:05');
    expect(fromLocalInput(toLocalInput(ms))).toBe(ms);
    expect(fromLocalInput('')).toBeNaN();
    expect(defaultClosing(new Date(2026, 11, 28, 9).getTime())).toBe(
      new Date(2027, 0, 4, 20).getTime(),
    );
  });
});

describe('tablero', () => {
  afterEach(() => vi.useRealTimers());

  it('voto simple: conteo en vivo, quién falta, y cambiar reemplaza', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions([decision({ id: 'd1', votes: { beto: ['o1'] } })]);
    renderAt('/g/g1/decisions', { decisions });
    expect(await screen.findByText('1 de 2 votaron')).toBeInTheDocument();
    expect(screen.getByText('Falta por votar: Ana')).toBeInTheDocument();

    await user.click(await option(/^JR Pass/));
    expect(decisions.vote).toHaveBeenLastCalledWith('g1', 'd1', 'ana', ['o1']);
    expect(await option(/^JR Pass\s*2 votos/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Ya votaron todos.')).toBeInTheDocument();

    await user.click(await option(/^JR Pass/));
    expect(decisions.vote).toHaveBeenCalledTimes(1);
    await user.click(await option(/^Regionales/));
    expect(decisions.vote).toHaveBeenLastCalledWith('g1', 'd1', 'ana', ['o2']);
    expect(await option(/^JR Pass\s*1 voto$/)).toHaveAttribute('aria-pressed', 'false');
    expect(await axeViolations()).toEqual([]);
  });

  it('voto múltiple: suma y quita, pero deja al menos una', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions([decision({ id: 'd1', multi: true })]);
    renderAt('/g/g1/decisions', { decisions });
    expect(await screen.findByText('Faltan por votar: Ana, Beto')).toBeInTheDocument();
    await user.click(await option(/^JR Pass/));
    await user.click(await option(/^Regionales/));
    expect(decisions.vote).toHaveBeenLastCalledWith('g1', 'd1', 'ana', ['o1', 'o2']);
    await user.click(await option(/^JR Pass/));
    expect(decisions.vote).toHaveBeenLastCalledWith('g1', 'd1', 'ana', ['o2']);
    await user.click(await option(/^Regionales/));
    expect(decisions.vote).toHaveBeenCalledTimes(3);
    expect((await screen.findAllByText(KEEP_ONE_OPTION_MESSAGE)).length).toBeGreaterThan(0);
  });

  it('si el voto no se guarda, avisa (al escribir o al confirmar el servidor)', async () => {
    const user = userEvent.setup();
    for (const late of [false, true]) {
      const { decisions } = createFakeDecisions([decision({ id: 'd1' })]);
      if (late) {
        const committed = Promise.reject(new DataError('permission-denied', 'x'));
        committed.catch(() => undefined);
        decisions.vote.mockResolvedValueOnce({ value: undefined, committed });
      } else {
        decisions.vote.mockRejectedValueOnce(new DataError('unknown', 'x'));
      }
      const { unmount } = renderAt('/g/g1/decisions', { decisions });
      await user.click(await option(/^JR Pass/));
      expect((await screen.findAllByText(DECISION_VOTE_FAILED_MESSAGE)).length).toBeGreaterThan(0);
      unmount();
    }
  });

  it('cerradas en solo lectura: ganadora y empate; las abiertas, por fecha de cierre', async () => {
    const now = Date.now();
    const past = now - 60_000;
    const { decisions } = createFakeDecisions([
      decision({ id: 'a', question: 'Tarde', closesAt: now + 200_000_000 }),
      decision({ id: 'b', question: 'Pronto', closesAt: now + 100_000_000 }),
      decision({ id: 'c', question: 'Lista', closesAt: past, votes: { ana: ['o2'] } }),
      decision({ id: 'd', question: 'Empatada', closesAt: past }),
    ]);
    renderAt('/g/g1/decisions', { decisions });
    const open = await screen.findByRole('list', { name: 'Abiertas' });
    expect(
      within(open)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['Pronto', 'Tarde']);
    const closed = within(screen.getByRole('list', { name: 'Cerradas' }));
    expect(closed.getByText('Regionales · Ganadora')).toBeInTheDocument();
    expect(closed.getByText('Empate — decide el organizador')).toBeInTheDocument();
    expect(closed.queryByRole('button')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('al llegar la hora de cierre deja de aceptar votos sin recargar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { decisions } = createFakeDecisions([
      decision({ id: 'd1', closesAt: Date.now() + 7_200_000, votes: { ana: ['o1'] } }),
    ]);
    renderAt('/g/g1/decisions', { decisions });
    await screen.findByRole('list', { name: 'Abiertas' });
    // Por tramos: el temporizador espera máximo una hora cada vez.
    for (let i = 0; i < 3; i += 1) {
      await act(() => vi.advanceTimersByTimeAsync(3_600_001));
    }
    expect(screen.getByText('JR Pass · Ganadora')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Abiertas' })).not.toBeInTheDocument();
  });

  it('sin decisiones invita a crear; sin miembros aún no muestra conteos falsos', async () => {
    const { unmount } = renderAt('/g/g1/decisions');
    expect(await screen.findByText('Decidan lo importante')).toBeInTheDocument();
    unmount();
    renderAt('/g/g1/decisions', {
      decisions: createFakeDecisions([decision({ id: 'd1' })]).decisions,
      groups: createFakeGroups(GROUP, []).groups,
    });
    expect(await screen.findByText('Cargando decisiones…')).toBeInTheDocument();
    expect(screen.queryByText(/votaron/)).not.toBeInTheDocument();
  });

  it('si no carga, lo dice', async () => {
    const { decisions } = createFakeDecisions();
    decisions.subscribe.mockImplementation((_g, cb) => {
      cb.error?.(new DataError('unavailable', 'x'));
      return () => undefined;
    });
    renderAt('/g/g1/decisions', { decisions });
    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos cargar/);
  });
});

describe('nueva decisión', () => {
  const fill = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(await screen.findByLabelText('¿Qué hay que decidir?'), '¿Hotel o Airbnb?');
    await user.type(screen.getByLabelText('Opción 1'), 'Hotel');
    await user.type(screen.getByLabelText('Opción 2'), 'Airbnb');
  };
  const save = () => screen.getByRole('button', { name: 'Crear decisión' });

  it('crea con varias opciones, tipo de voto y fecha, y vuelve al tablero', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions();
    const { router } = renderAt('/g/g1/decisions/new', { decisions });
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Agregar otra opción' }));
    expect(screen.getByLabelText('Opción 3')).toHaveFocus();
    await user.keyboard('Ryokan');
    await user.click(screen.getByLabelText('Varias opciones'));
    const when = toLocalInput(defaultClosing(Date.now()) + 86_400_000);
    fireEvent.change(screen.getByLabelText('Cierra el'), { target: { value: when } });
    await user.click(save());

    expect(decisions.create).toHaveBeenCalledWith(
      'g1',
      'ana',
      expect.objectContaining({
        question: '¿Hotel o Airbnb?',
        options: ['Hotel', 'Airbnb', 'Ryokan'],
        multi: true,
        closesAt: fromLocalInput(when),
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/g/g1/decisions'));
    expect(await screen.findByRole('heading', { name: '¿Hotel o Airbnb?' })).toBeInTheDocument();
  });

  it('vacía marca los errores y no guarda; fecha pasada o borrada tampoco', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions();
    renderAt('/g/g1/decisions/new', { decisions });
    await user.click(await screen.findByRole('button', { name: 'Crear decisión' }));
    expect(screen.getByText('Escribe entre 2 y 10 opciones.')).toBeInTheDocument();
    expect(screen.getByLabelText('¿Qué hay que decidir?')).toBeInvalid();
    expect(await axeViolations()).toEqual([]);
    await fill(user);
    for (const value of ['2020-01-01T10:00', '']) {
      fireEvent.change(screen.getByLabelText('Cierra el'), { target: { value } });
      await user.click(save());
      expect(screen.getByText('Elige una fecha de cierre en el futuro.')).toBeInTheDocument();
    }
    expect(decisions.create).not.toHaveBeenCalled();
  });

  it('entre 2 y 10 opciones; al quitar una el foco no se pierde', async () => {
    const user = userEvent.setup();
    renderAt('/g/g1/decisions/new');
    const add = await screen.findByRole('button', { name: 'Agregar otra opción' });
    expect(screen.queryByRole('button', { name: /^Quitar/ })).not.toBeInTheDocument();
    for (let i = 0; i < 8; i += 1) await user.click(add);
    expect(screen.getAllByLabelText(/^Opción \d+$/)).toHaveLength(10);
    expect(add).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Opción 2'), 'Segunda');
    await user.click(screen.getByRole('button', { name: 'Quitar la opción 1' }));
    expect(screen.getByLabelText('Opción 1')).toHaveValue('Segunda');
    expect(screen.getByLabelText('Opción 1')).toHaveFocus();
    expect(screen.getAllByLabelText(/^Opción \d+$/)).toHaveLength(9);
    await user.click(screen.getByRole('button', { name: 'Quitar la opción 5' }));
    expect(screen.getByLabelText('Opción 1')).toHaveFocus();
  });

  it('si falla al guardar, lo dice y deja reintentar', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions();
    decisions.create.mockRejectedValueOnce(new DataError('unknown', 'x'));
    renderAt('/g/g1/decisions/new', { decisions });
    await fill(user);
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(save()).toBeEnabled();
  });

  it('si el servidor la rechaza después, avisa', async () => {
    const user = userEvent.setup();
    const { decisions } = createFakeDecisions();
    const committed = Promise.reject(new DataError('permission-denied', 'x'));
    committed.catch(() => undefined);
    decisions.create.mockResolvedValueOnce({ value: { id: 'd1' }, committed });
    renderAt('/g/g1/decisions/new', { decisions });
    await fill(user);
    await user.click(save());
    expect((await screen.findAllByText(/El servidor no aceptó/)).length).toBeGreaterThan(0);
  });
});
