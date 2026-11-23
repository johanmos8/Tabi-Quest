import { describe, expect, it } from 'vitest';
import {
  pendingSettlements,
  votingQueue,
  formatScore,
  VOTE_OPTIONS,
  deriveProposalStatus,
  majority,
  PROPOSAL_STATUS_LABEL,
  settlementFor,
  sortProposals,
  tallyVotes,
  type DeriveStatusInput,
  type ProposalStatus,
  type Vote,
  type Votes,
} from './proposals';

/** T-021 · PLAN-03, PLAN-04. Grupo de ejemplo de 6 (S1). */
const SIX = ['ana', 'beto', 'caro', 'dani', 'johan', 'mafe'] as const;

/** Construye votos a partir de una cadena: '+' Quiero, '0' Me da igual, '-' Paso, '.' sin votar. */
function votesOf(pattern: string, members: readonly string[] = SIX): Votes {
  const map: Record<string, Vote> = {};
  [...pattern].forEach((c, i) => {
    const uid = members[i]!;
    if (c === '+') map[uid] = 1;
    if (c === '0') map[uid] = 0;
    if (c === '-') map[uid] = -1;
  });
  return map;
}

describe('majority (PLAN-04.2, 04.7)', () => {
  it.each([
    [1, 1],
    [2, 2],
    [3, 2],
    [5, 3],
    [6, 4],
    [7, 4],
    [12, 7],
  ])('%i miembros → %i por defecto (mitad + 1)', (members, expected) => {
    expect(majority(members)).toBe(expected);
  });

  it('respeta el umbral del organizador, acotado entre 1 y el total', () => {
    expect(majority(6, 3)).toBe(3);
    expect(majority(6, 0)).toBe(1);
    expect(majority(6, 9)).toBe(6);
    expect(majority(6, null)).toBe(4);
  });

  it('rechaza grupos vacíos y umbrales no enteros', () => {
    expect(() => majority(0)).toThrow(RangeError);
    expect(() => majority(2.5)).toThrow(RangeError);
    expect(() => majority(6, 3.5)).toThrow('Umbral inválido');
  });
});

describe('tallyVotes (PLAN-03)', () => {
  it('cuenta Quiero, Me da igual, Paso, puntaje y votantes', () => {
    expect(tallyVotes(votesOf('++0-..'), SIX)).toEqual({
      up: 2,
      neutral: 1,
      down: 1,
      score: 1,
      voters: 4,
    });
  });

  it('ignora votos de ex miembros y valores inválidos', () => {
    const votes = { ...votesOf('+'), exmiembro: 1, beto: 2 } as unknown as Votes;
    expect(tallyVotes(votes, SIX)).toMatchObject({ up: 1, voters: 1, score: 1 });
  });

  it('un miembro repetido en la lista cuenta una sola vez', () => {
    expect(tallyVotes(votesOf('+'), ['ana', 'ana']).voters).toBe(1);
  });

  it('no confunde propiedades heredadas con votos', () => {
    expect(tallyVotes({}, ['toString', 'constructor']).voters).toBe(0);
  });
});

describe('deriveProposalStatus (PLAN-04.2 a 04.6) con 6 miembros', () => {
  const base = (pattern: string, extra: Partial<DeriveStatusInput> = {}): ProposalStatus =>
    deriveProposalStatus({ votes: votesOf(pattern), memberIds: SIX, ...extra });

  it.each<[string, string, ProposalStatus]>([
    ['sin votos', '......', 'open'],
    ['solo el autor', '+.....', 'open'],
    ['3 Quiero no alcanzan', '+++...', 'open'],
    ['4 Quiero y 0 Paso → Aprobada', '++++..', 'approved'],
    ['4 Quiero + 2 Me da igual → Aprobada', '++++00', 'approved'],
    ['6 Quiero → Aprobada', '++++++', 'approved'],
    ['4 Quiero y 1 Paso: un Paso bloquea la aprobación', '++++-.', 'open'],
    ['4 Paso → Descartada', '----..', 'discarded'],
    ['4 Paso aunque haya 2 Quiero → Descartada', '----++', 'discarded'],
    ['3 Paso no alcanzan', '---...', 'open'],
    ['todos votaron sin mayoría → Sin consenso', '+++---', 'no-consensus'],
    ['todos votaron, 4 Quiero y 1 Paso → Sin consenso', '++++-0', 'no-consensus'],
    ['todos Me da igual → Sin consenso', '000000', 'no-consensus'],
  ])('%s', (_case, pattern, expected) => {
    expect(base(pattern)).toBe(expected);
  });

  it('el override manual del organizador gana sobre los votos', () => {
    expect(base('------', { manualStatus: 'approved' })).toBe('approved');
    expect(base('++++++', { manualStatus: 'discarded' })).toBe('discarded');
    expect(base('++++++', { manualStatus: 'open' })).toBe('open');
  });

  it('el override manual gana sobre el resultado asentado', () => {
    expect(base('++++..', { settledStatus: 'approved', manualStatus: 'discarded' })).toBe(
      'discarded',
    );
  });

  it('el umbral del organizador cambia la mayoría', () => {
    expect(base('+++...', { majorityThreshold: 3 })).toBe('approved');
    expect(base('++++..', { majorityThreshold: 5 })).toBe('open');
  });
});

describe('cambio de miembros (PLAN-04.6)', () => {
  const SEVEN = [...SIX, 'nuevo'];

  it('sin resultado asentado, la mayoría se recalcula con los miembros actuales', () => {
    const votes = votesOf('++++..');
    expect(deriveProposalStatus({ votes, memberIds: SIX })).toBe('approved');
    // Con 7 la mayoría es 4: sigue aprobada.
    expect(deriveProposalStatus({ votes, memberIds: SEVEN })).toBe('approved');
    // Con 8 la mayoría es 5: sin asentar, volvería a abrirse.
    expect(deriveProposalStatus({ votes, memberIds: [...SEVEN, 'otro'] })).toBe('open');
  });

  it('un resultado asentado no se revierte al cambiar los miembros', () => {
    const votes = votesOf('++++..');
    const eight = [...SEVEN, 'otro'];
    expect(deriveProposalStatus({ votes, memberIds: eight, settledStatus: 'approved' })).toBe(
      'approved',
    );
    expect(
      deriveProposalStatus({
        votes: votesOf('----..'),
        memberIds: eight,
        settledStatus: 'discarded',
      }),
    ).toBe('discarded');
  });

  it('el override manual no se revierte al cambiar los miembros', () => {
    const votes = votesOf('------');
    for (const memberIds of [SIX, SEVEN, ['ana', 'beto']]) {
      expect(deriveProposalStatus({ votes, memberIds, manualStatus: 'approved' })).toBe('approved');
    }
  });

  it('si sale un miembro, su voto deja de contar', () => {
    const votes = votesOf('++++-.'); // el 5.º miembro (johan) votó Paso
    expect(deriveProposalStatus({ votes, memberIds: SIX })).toBe('open');
    const sinJohan = SIX.filter((m) => m !== 'johan');
    expect(deriveProposalStatus({ votes, memberIds: sinJohan })).toBe('approved');
  });

  it('los votos de ex miembros no cuentan para "todos votaron"', () => {
    const votes = { ...votesOf('+++---'), exmiembro: 1 as Vote };
    expect(deriveProposalStatus({ votes, memberIds: SIX })).toBe('no-consensus');
  });
});

describe('sortProposals (PLAN-04.1)', () => {
  const p = (id: string, pattern: string, createdAt: number) => ({
    id,
    votes: votesOf(pattern),
    createdAt,
  });

  it('ordena por puntaje, luego por Quiero, luego la más antigua, luego el id', () => {
    const list = [
      p('e', '+.....', 5), // score 1, 1 Quiero
      p('d', '++-...', 4), // score 1, 2 Quiero
      p('c', '+++...', 3), // score 3
      p('a', '++-...', 9), // score 1, 2 Quiero, más nueva que d
      p('b', '++-...', 9), // igual que a; desempata el id
      p('f', '--....', 1), // score −2
    ];
    expect(sortProposals(list, SIX).map((x) => x.id)).toEqual(['c', 'd', 'a', 'b', 'e', 'f']);
  });

  it('no modifica la lista original y conserva el tipo', () => {
    const list = [p('x', '-.....', 1), p('y', '+.....', 2)] as const;
    const sorted = sortProposals(list, SIX);
    expect(list.map((x) => x.id)).toEqual(['x', 'y']);
    expect(sorted.map((x) => x.id)).toEqual(['y', 'x']);
  });

  it('ignora votos de ex miembros al ordenar', () => {
    const list = [{ id: 'a', votes: { exmiembro: 1 } as Votes, createdAt: 1 }, p('b', '+.....', 2)];
    expect(sortProposals(list, SIX).map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('en empate total desempata por id en cualquier orden de entrada, y tolera ids repetidos', () => {
    const z = p('z', '+.....', 1);
    const a = p('a', '+.....', 1);
    expect(sortProposals([z, a], SIX).map((x) => x.id)).toEqual(['a', 'z']);
    expect(sortProposals([a, z], SIX).map((x) => x.id)).toEqual(['a', 'z']);
    const twin = p('a', '+.....', 1);
    expect(sortProposals([a, twin], SIX)).toEqual([a, twin]);
  });

  it('una lista vacía devuelve una lista vacía', () => {
    expect(sortProposals([], SIX)).toEqual([]);
  });
});

describe('PROPOSAL_STATUS_LABEL', () => {
  it('nombra cada estado en español', () => {
    expect(PROPOSAL_STATUS_LABEL).toEqual({
      open: 'Abierta',
      approved: 'Aprobada',
      discarded: 'Descartada',
      'no-consensus': 'Sin consenso',
    });
  });
});

describe('settlementFor (T-025, PLAN-04.6)', () => {
  const input = (pattern: string, extra: Partial<DeriveStatusInput> = {}) => ({
    votes: votesOf(pattern),
    memberIds: SIX,
    ...extra,
  });

  it('asienta "approved" o "discarded" cuando los votos lo deciden', () => {
    expect(settlementFor(input('++++..'))).toBe('approved');
    expect(settlementFor(input('----..'))).toBe('discarded');
  });

  it('no asienta abiertas ni sin consenso', () => {
    expect(settlementFor(input('+++...'))).toBeNull();
    expect(settlementFor(input('+++---'))).toBeNull();
  });

  it('no vuelve a asentar ni pisa el override del organizador', () => {
    expect(settlementFor(input('++++..', { settledStatus: 'approved' }))).toBeNull();
    expect(settlementFor(input('----..', { manualStatus: 'approved' }))).toBeNull();
  });
});

describe('votos en pantalla (T-022)', () => {
  it('las tres opciones en orden: Quiero, Me da igual, Paso', () => {
    expect(VOTE_OPTIONS.map((o) => [o.vote, o.label])).toEqual([
      [1, 'Quiero'],
      [0, 'Me da igual'],
      [-1, 'Paso'],
    ]);
  });

  it.each([
    [3, '+3'],
    [0, '0'],
    [-2, '−2'],
  ])('puntaje %i → %s', (score, text) => {
    expect(formatScore(score)).toBe(text);
  });
});

describe('votingQueue (T-023 · PLAN-03.4)', () => {
  const members = ['ana', 'beto', 'carla', 'dani', 'eva', 'fer'];
  const p = (id: string, votes: Votes, createdAt: number | null, extra = {}) => ({
    id,
    votes,
    createdAt,
    ...extra,
  });

  it('solo las abiertas que aún no voté, de la más antigua a la más nueva', () => {
    const queue = votingQueue(
      [
        p('nueva', { beto: 1 }, 30),
        p('vieja', {}, 10),
        p('votada', { ana: 0 }, 5),
        p('aprobada', { beto: 1, carla: 1, dani: 1, eva: 1 }, 1),
        p('descartada-a-mano', {}, 2, { manualStatus: 'discarded' }),
        p('asentada', {}, 3, { settledStatus: 'approved' }),
        p('reabierta', { beto: 1, carla: 1, dani: 1, eva: 1 }, 4, { manualStatus: 'open' }),
      ],
      'ana',
      members,
    );
    expect(queue.map((q) => q.id)).toEqual(['reabierta', 'vieja', 'nueva']);
  });

  it('las recién creadas sin hora del servidor van al final; en empate, por id', () => {
    const queue = votingQueue(
      [p('z', {}, null), p('b', {}, 7), p('a', {}, 7), p('y', {}, null)],
      'ana',
      members,
    );
    expect(queue.map((q) => q.id)).toEqual(['a', 'b', 'y', 'z']);
  });

  it('mientras los miembros no cargan, la cola está vacía (no lanza)', () => {
    expect(votingQueue([p('x', {}, 1)], 'ana', [])).toEqual([]);
  });

  it('respeta el umbral de mayoría del organizador', () => {
    // Con umbral 2, dos "Quiero" ya la aprueban: deja de estar en la cola.
    const proposals = [p('x', { beto: 1, carla: 1 }, 1)];
    expect(votingQueue(proposals, 'ana', members)).toHaveLength(1);
    expect(votingQueue(proposals, 'ana', members, 2)).toHaveLength(0);
  });
});

describe('pendingSettlements (T-025 · PLAN-04.6)', () => {
  const six = ['ana', 'beto', 'carla', 'dani', 'eva', 'fer'];
  const q = (id: string, votes: Votes, extra = {}) => ({ id, votes, createdAt: 1, ...extra });
  const list = [
    q('aprobada', { ana: 1, beto: 1, carla: 1, dani: 1 }),
    q('descartada', { ana: -1, beto: -1, carla: -1, dani: -1 }),
    q('abierta', { ana: 1 }),
    q('ya-asentada', { ana: 1, beto: 1, carla: 1, dani: 1 }, { settledStatus: 'approved' }),
    q('con-override', { ana: 1, beto: 1, carla: 1, dani: 1 }, { manualStatus: 'open' }),
  ];

  it('solo las que los votos deciden y nadie asentó ni tocó a mano', () => {
    expect(pendingSettlements(list, six, 6)).toEqual([
      { id: 'aprobada', status: 'approved' },
      { id: 'descartada', status: 'discarded' },
    ]);
  });

  it('con la lista de miembros incompleta (caché) no asienta nada', () => {
    // 4 de 6 cargados: con solo ana..dani, "abierta" no cambia, pero el riesgo es aprobar con menos gente.
    expect(pendingSettlements([q('x', { ana: 1, beto: 1 })], ['ana', 'beto'], 6)).toEqual([]);
    expect(pendingSettlements(list, [], 0)).toEqual([]);
  });

  it('con una sola persona en el grupo no asienta (su Quiero no es "el grupo")', () => {
    expect(pendingSettlements([q('x', { ana: 1 })], ['ana'], 1)).toEqual([]);
    expect(pendingSettlements([q('x', { ana: 1, beto: 1 })], ['ana', 'beto'], 2)).toEqual([
      { id: 'x', status: 'approved' },
    ]);
  });

  it('respeta el umbral del organizador', () => {
    expect(pendingSettlements([q('x', { ana: 1, beto: 1 })], six, 6, 2)).toEqual([
      { id: 'x', status: 'approved' },
    ]);
  });
});
