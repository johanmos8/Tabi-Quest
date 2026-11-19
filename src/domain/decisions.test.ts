import { describe, expect, it } from 'vitest';
import {
  DECISION_STATUS_LABEL,
  deriveDecisionResult,
  normalizeDecisionDraft,
  optionId,
  orderedOptions,
  validateDecisionVote,
  type DecisionState,
} from './decisions';

/** T-029 · PLAN-08.1 a 08.5. Reloj fijo: "ahora" y una fecha de cierre una semana después. */
const NOW = Date.UTC(2026, 11, 1, 15, 0);
const WEEK = 7 * 24 * 60 * 60 * 1000;
const SIX = ['ana', 'beto', 'caro', 'dani', 'johan', 'mafe'];

describe('normalizeDecisionDraft (PLAN-08.1)', () => {
  it('arma la decisión con ids o1…oN y tipo "custom" por defecto', () => {
    expect(
      normalizeDecisionDraft(
        {
          question: '  ¿Qué   ciudades visitamos? ',
          description: '  ',
          options: [' Tokio ', 'Kioto', '', 'Osaka'],
          multi: true,
          closesAt: NOW + WEEK,
        },
        NOW,
      ),
    ).toEqual({
      ok: true,
      value: {
        question: '¿Qué ciudades visitamos?',
        description: null,
        options: { o1: 'Tokio', o2: 'Kioto', o3: 'Osaka' },
        multi: true,
        closesAt: NOW + WEEK,
        kind: 'custom',
      },
    });
  });

  it('conserva el tipo semilla', () => {
    const r = normalizeDecisionDraft(
      {
        question: 'Fechas',
        options: ['6–20 nov', '13–27 nov'],
        multi: false,
        closesAt: NOW + 1,
        kind: 'dates',
      },
      NOW,
    );
    expect(r.ok && r.value.kind).toBe('dates');
  });

  it('devuelve todos los errores por campo', () => {
    expect(
      normalizeDecisionDraft(
        {
          question: ' ',
          description: 'd'.repeat(1001),
          options: ['Solo una'],
          multi: false,
          closesAt: NOW,
          kind: 'otra' as never,
        },
        NOW,
      ),
    ).toEqual({
      ok: false,
      errors: {
        question: 'Escribe la pregunta, por ejemplo "¿Qué ciudades visitamos?".',
        description: 'Usa máximo 1000 caracteres.',
        options: 'Escribe entre 2 y 10 opciones.',
        closesAt: 'Elige una fecha de cierre en el futuro.',
        kind: 'Tipo de decisión inválido.',
      },
    });
  });

  it.each([
    ['11 opciones', { options: Array.from({ length: 11 }, (_, i) => `Opción ${i}`) }, 'options'],
    ['opciones repetidas sin importar mayúsculas', { options: ['Tokio', 'tokio'] }, 'options'],
    ['una opción de 81 caracteres', { options: ['a'.repeat(81), 'b'] }, 'options'],
    ['pregunta de 201 caracteres', { question: 'p'.repeat(201) }, 'question'],
    ['fecha no numérica', { closesAt: Number.NaN }, 'closesAt'],
  ] as const)('rechaza %s', (_name, override, field) => {
    const r = normalizeDecisionDraft(
      { question: 'P', options: ['A', 'B'], multi: false, closesAt: NOW + 1, ...override },
      NOW,
    );
    expect(r.ok ? {} : r.errors).toHaveProperty(field);
  });
});

describe('opciones', () => {
  it('ordena por el número del id, también de o10', () => {
    expect(optionId(9)).toBe('o10');
    const options = { o10: 'J', o2: 'B', o1: 'A' };
    expect(orderedOptions(options).map((o) => o.id)).toEqual(['o1', 'o2', 'o10']);
  });
});

describe('validateDecisionVote', () => {
  const single = { options: { o1: 'Tokio', o2: 'Kioto' }, multi: false };
  const multi = { ...single, multi: true };

  it('voto simple: exactamente una opción existente', () => {
    expect(validateDecisionVote(single, ['o2'])).toEqual({ ok: true, value: ['o2'] });
    expect(validateDecisionVote(single, ['o1', 'o2'])).toEqual({
      ok: false,
      error: 'Elige una sola opción.',
    });
  });

  it('voto múltiple: varias, sin repetir', () => {
    expect(validateDecisionVote(multi, ['o1', 'o2'])).toEqual({ ok: true, value: ['o1', 'o2'] });
    expect(validateDecisionVote(multi, ['o1', 'o1'])).toMatchObject({ ok: false });
  });

  it('rechaza votos vacíos y opciones que no existen', () => {
    expect(validateDecisionVote(multi, [])).toEqual({
      ok: false,
      error: 'Elige al menos una opción.',
    });
    expect(validateDecisionVote(multi, ['o9'])).toEqual({
      ok: false,
      error: 'Esa opción ya no existe.',
    });
    expect(validateDecisionVote(multi, ['toString'])).toMatchObject({ ok: false });
  });
});

describe('deriveDecisionResult (PLAN-08.2 a 08.5)', () => {
  const cities: DecisionState = {
    options: { o1: 'Tokio', o2: 'Kioto', o3: 'Osaka' },
    votes: {},
    closesAt: NOW + WEEK,
    closedAt: null,
    resultOptionId: null,
  };
  const state = (votes: DecisionState['votes'], extra: Partial<DecisionState> = {}) => ({
    ...cities,
    votes,
    ...extra,
  });

  it('abierta: cuenta votos en vivo, muestra quién va ganando y quién falta (PLAN-08.2)', () => {
    const r = deriveDecisionResult(
      state({ ana: ['o1'], beto: ['o1', 'o2'], caro: ['o2'] }),
      SIX,
      NOW,
    );
    expect(r).toEqual({
      status: 'open',
      counts: { o1: 2, o2: 2, o3: 0 },
      leaders: ['o1', 'o2'],
      resultOptionId: null,
      voters: ['ana', 'beto', 'caro'],
      pending: ['dani', 'johan', 'mafe'],
      canCloseEarly: false,
    });
  });

  it('abierta sin votos: nadie va ganando', () => {
    expect(deriveDecisionResult(cities, SIX, NOW).leaders).toEqual([]);
  });

  it('si todos votaron antes del cierre, el organizador puede cerrarla ya (PLAN-08.5)', () => {
    const all = Object.fromEntries(SIX.map((u) => [u, ['o1']]));
    expect(deriveDecisionResult(state(all), SIX, NOW).canCloseEarly).toBe(true);
    expect(deriveDecisionResult(cities, [], NOW).canCloseEarly).toBe(false);
  });

  it('al llegar la fecha se cierra con la ganadora (PLAN-08.3)', () => {
    const r = deriveDecisionResult(
      state({ ana: ['o2'], beto: ['o2'], caro: ['o1'] }),
      SIX,
      NOW + WEEK,
    );
    expect(r).toMatchObject({ status: 'closed', leaders: ['o2'], resultOptionId: 'o2' });
  });

  it('un cierre anticipado del organizador también la cierra', () => {
    const r = deriveDecisionResult(state({ ana: ['o3'] }, { closedAt: NOW - 1 }), SIX, NOW);
    expect(r).toMatchObject({ status: 'closed', resultOptionId: 'o3' });
  });

  it('empate al cerrar: "decide el organizador" con las empatadas (PLAN-08.4)', () => {
    const r = deriveDecisionResult(state({ ana: ['o1'], beto: ['o3'] }), SIX, NOW + WEEK);
    expect(r).toMatchObject({ status: 'tie', leaders: ['o1', 'o3'], resultOptionId: null });
    expect(DECISION_STATUS_LABEL[r.status]).toBe('Empate — decide el organizador');
  });

  it('nadie votó al cerrar: empate entre todas', () => {
    const r = deriveDecisionResult(cities, SIX, NOW + WEEK);
    expect(r).toMatchObject({ status: 'tie', leaders: ['o1', 'o2', 'o3'] });
  });

  it('el organizador rompe el empate con resultOptionId', () => {
    const r = deriveDecisionResult(
      state({ ana: ['o1'], beto: ['o3'] }, { resultOptionId: 'o3' }),
      SIX,
      NOW + WEEK,
    );
    expect(r).toMatchObject({ status: 'closed', leaders: ['o3'], resultOptionId: 'o3' });
  });

  it('un resultOptionId que no existe se ignora', () => {
    const r = deriveDecisionResult(
      state({ ana: ['o1'] }, { resultOptionId: 'o9' }),
      SIX,
      NOW + WEEK,
    );
    expect(r.resultOptionId).toBe('o1');
  });

  it('ignora votos de ex miembros, opciones inexistentes y repetidas', () => {
    const r = deriveDecisionResult(
      state({ ana: ['o1', 'o1', 'o9'], exmiembro: ['o2'], beto: ['o9'] }),
      SIX,
      NOW,
    );
    expect(r.counts).toEqual({ o1: 1, o2: 0, o3: 0 });
    expect(r.voters).toEqual(['ana']);
    expect(r.pending).toContain('beto');
  });
});
