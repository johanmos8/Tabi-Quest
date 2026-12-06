// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseGroup, parseMember } from './groups';
import { parseDecision } from './decisions';
import { parseFeedEvent } from './feed';
import { parseProfile } from './profile';
import { parseProposal } from './proposals';
import { toMillis } from './subscription';

/** T-014 / T-019: la app nunca confía en la forma de lo que llega de la base de datos. */
const ts = (ms: number) => ({ toMillis: () => ms });

describe('toMillis', () => {
  it('convierte Timestamps y descarta lo demás', () => {
    expect(toMillis(ts(1_700_000_000_000))).toBe(1_700_000_000_000);
    expect(toMillis(null)).toBeNull();
    expect(toMillis('2026-11-19')).toBeNull();
    expect(toMillis({ toMillis: () => Number.NaN })).toBeNull();
  });
});

describe('parseGroup', () => {
  const valid = {
    name: 'Japón 2027',
    inviteCode: 'K7MPQ2',
    memberCount: 6,
    ownerIds: ['ana', 42],
    settings: { majority: 3, guestsEnabled: true },
    trip: {
      durationDays: 14,
      cityIds: ['tokyo', null, 'kyoto'],
      startDate: '2027-11-08',
      planningRate: { jpyToCop: 27, jpyToUsd: 'x' },
    },
    createdAt: ts(1),
  };

  it('lee un grupo completo y limpia valores inválidos dentro de listas', () => {
    expect(parseGroup('g1', valid)).toEqual({
      id: 'g1',
      name: 'Japón 2027',
      inviteCode: 'K7MPQ2',
      memberCount: 6,
      ownerIds: ['ana'],
      settings: { majority: 3, guestsEnabled: true },
      trip: {
        durationDays: 14,
        cityIds: ['tokyo', 'kyoto'],
        startDate: '2027-11-08',
        currency: 'JPY',
        planningRate: { jpyToCop: 27 },
      },
      createdAt: 1,
    });
  });

  it('usa valores por defecto donde puede', () => {
    const g = parseGroup('g1', { ...valid, settings: undefined, trip: {}, createdAt: null });
    expect(g).toMatchObject({
      settings: { majority: null, guestsEnabled: false },
      trip: { durationDays: 15, cityIds: [], startDate: null, planningRate: null },
      createdAt: null,
    });
  });

  it.each([
    ['null', null],
    ['un arreglo', []],
    ['sin nombre', { ...valid, name: 3 }],
    ['sin código', { ...valid, inviteCode: undefined }],
    ['sin memberCount', { ...valid, memberCount: '6' }],
    ['sin ownerIds', { ...valid, ownerIds: 'ana' }],
    ['sin viaje', { ...valid, trip: null }],
  ])('rechaza %s', (_name, data) => {
    expect(parseGroup('g1', data)).toBeNull();
  });
});

describe('parseMember', () => {
  it('lee un miembro', () => {
    expect(
      parseMember('ana', { role: 'owner', nickname: 'Ana', avatarId: 'z1', joinedAt: ts(5) }),
    ).toEqual({
      uid: 'ana',
      role: 'owner',
      nickname: 'Ana',
      avatarId: 'z1',
      status: 'active',
      joinedAt: 5,
    });
    expect(parseMember('b', { role: 'guest', nickname: 'B' })?.avatarId).toBe('');
  });

  it('rechaza roles desconocidos o sin apodo', () => {
    expect(parseMember('x', { role: 'admin', nickname: 'X' })).toBeNull();
    expect(parseMember('x', { role: 'member' })).toBeNull();
    expect(parseMember('x', 'basura')).toBeNull();
  });
});

describe('parseProposal', () => {
  const valid = {
    authorId: 'beto',
    title: 'Fushimi Inari',
    category: 'temple',
    cityId: 'kyoto',
    costJpy: 0,
    link: 'https://maps.app.goo.gl/x',
    note: 'Temprano',
    votes: { beto: 1, eva: -1, ana: 0, hacker: 5, raro: '1' },
    manualStatus: 'approved',
    settledStatus: 'discarded',
    source: 'seed',
    createdAt: ts(10),
    updatedAt: ts(20),
    deletedAt: null,
  };

  it('lee una propuesta y descarta votos inválidos uno por uno', () => {
    expect(parseProposal('p1', valid)).toEqual({
      id: 'p1',
      authorId: 'beto',
      title: 'Fushimi Inari',
      category: 'temple',
      cityId: 'kyoto',
      costJpy: 0,
      link: 'https://maps.app.goo.gl/x',
      note: 'Temprano',
      votes: { beto: 1, eva: -1, ana: 0 },
      manualStatus: 'approved',
      manualBy: null,
      manualAt: null,
      settledStatus: 'discarded',
      source: 'seed',
      suggestedDay: null,
      createdAt: 10,
      updatedAt: 20,
      deletedAt: null,
    });
  });

  it('normaliza campos opcionales o inválidos', () => {
    const p = parseProposal('p1', {
      ...valid,
      cityId: undefined,
      costJpy: 1.5,
      link: 3,
      note: null,
      votes: null,
      manualStatus: 'quizás',
      settledStatus: 'open',
      source: 'otra',
    });
    expect(p).toMatchObject({
      cityId: 'tbd',
      costJpy: null,
      link: null,
      note: null,
      votes: {},
      manualStatus: null,
      settledStatus: null,
      source: 'user',
    });
  });

  it.each([
    ['null', null],
    ['sin autor', { ...valid, authorId: undefined }],
    ['sin título', { ...valid, title: null }],
    ['con categoría desconocida', { ...valid, category: 'karaoke' }],
  ])('rechaza %s', (_name, data) => {
    expect(parseProposal('p1', data)).toBeNull();
  });
});

describe('parseDecision', () => {
  const valid = {
    authorId: 'beto',
    question: '¿Qué ciudades visitamos?',
    description: 'Elige todas las que quieras',
    options: { o1: 'Tokio', o2: 'Kioto', basura: 'x', o3: 7 },
    multi: true,
    kind: 'cities',
    closesAt: ts(100),
    votes: { ana: ['o1', 3, 'o2'], beto: 'o1' },
    closedAt: null,
    resultOptionId: null,
    createdAt: ts(1),
  };

  it('lee una decisión y descarta opciones y votos mal formados', () => {
    expect(parseDecision('d1', valid)).toEqual({
      id: 'd1',
      authorId: 'beto',
      question: '¿Qué ciudades visitamos?',
      description: 'Elige todas las que quieras',
      options: { o1: 'Tokio', o2: 'Kioto' },
      multi: true,
      kind: 'cities',
      votes: { ana: ['o1', 'o2'] },
      closesAt: 100,
      closedAt: null,
      resultOptionId: null,
      createdAt: 1,
    });
  });

  it('normaliza campos opcionales', () => {
    const d = parseDecision('d1', {
      ...valid,
      description: 5,
      multi: 'sí',
      kind: 'otra',
      votes: null,
      closedAt: ts(50),
      resultOptionId: 'o2',
    });
    expect(d).toMatchObject({
      description: null,
      multi: false,
      kind: 'custom',
      votes: {},
      closedAt: 50,
      resultOptionId: 'o2',
    });
  });

  it.each([
    ['null', null],
    ['sin autor', { ...valid, authorId: 1 }],
    ['sin pregunta', { ...valid, question: undefined }],
    ['sin fecha de cierre', { ...valid, closesAt: '2027-01-01' }],
    ['sin opciones', { ...valid, options: null }],
    ['con menos de dos opciones válidas', { ...valid, options: { o1: 'Tokio', x: 'y' } }],
  ])('rechaza %s', (_name, data) => {
    expect(parseDecision('d1', data)).toBeNull();
  });
});

describe('parseFeedEvent (T-025)', () => {
  it('lee un evento y descarta datos que no son texto', () => {
    expect(
      parseFeedEvent('closed_d1', {
        type: 'decision-closed',
        refId: 'd1',
        actorId: null,
        at: ts(7),
        data: { status: 'closed', resultOptionId: null, raro: 3 },
      }),
    ).toEqual({
      id: 'closed_d1',
      type: 'decision-closed',
      refId: 'd1',
      actorId: null,
      at: 7,
      data: { status: 'closed', resultOptionId: null },
    });
  });

  it('acepta actor y datos ausentes', () => {
    expect(
      parseFeedEvent('m', { type: 'proposal-manual', refId: 'p1', actorId: 'ana', data: null }),
    ).toMatchObject({ actorId: 'ana', data: {}, at: null });
  });

  it.each([
    ['null', null],
    ['tipo desconocido', { type: 'otro', refId: 'x' }],
    ['sin refId', { type: 'decision-closed' }],
  ])('rechaza %s', (_name, data) => {
    expect(parseFeedEvent('e', data)).toBeNull();
  });
});

describe('parseProposal · registro del override (T-025)', () => {
  it('lee quién y cuándo', () => {
    const p = parseProposal('p1', {
      authorId: 'beto',
      title: 'X',
      category: 'food',
      manualStatus: 'open',
      manualBy: 'ana',
      manualAt: ts(9),
    });
    expect(p).toMatchObject({ manualStatus: 'open', manualBy: 'ana', manualAt: 9 });
    expect(parseProposal('p2', { authorId: 'b', title: 'Y', category: 'food' })).toMatchObject({
      manualBy: null,
      manualAt: null,
    });
  });
});

describe('parseProposal · día sugerido (T-026)', () => {
  it('lee el día sugerido entero y descarta lo demás', () => {
    const base = { authorId: 'ana', title: 'Senso-ji', category: 'temple', source: 'seed' };
    expect(parseProposal('seed-d02-sensoji', { ...base, suggestedDay: 2 })?.suggestedDay).toBe(2);
    expect(parseProposal('x', { ...base, suggestedDay: 2.5 })?.suggestedDay).toBeNull();
    expect(parseProposal('x', base)?.suggestedDay).toBeNull();
  });
});

describe('parseProfile (T-013)', () => {
  it('lee apodo y avatar; sin grupo, activeGroupId es null', () => {
    expect(parseProfile({ nickname: 'Ana', avatarId: 'sol', updatedAt: {} })).toEqual({
      nickname: 'Ana',
      avatarId: 'sol',
      activeGroupId: null,
    });
  });

  it('lee el grupo activo (T-014) e ignora valores que no son un id', () => {
    expect(
      parseProfile({ nickname: 'Ana', avatarId: 'sol', activeGroupId: 'g1' })?.activeGroupId,
    ).toBe('g1');
    expect(
      parseProfile({ nickname: 'Ana', avatarId: 'sol', activeGroupId: '' })?.activeGroupId,
    ).toBeNull();
    expect(
      parseProfile({ nickname: 'Ana', avatarId: 'sol', activeGroupId: 7 })?.activeGroupId,
    ).toBeNull();
  });

  it.each([
    ['sin documento', undefined],
    ['sin apodo', { avatarId: 'sol' }],
    ['con apodo corto', { nickname: 'A', avatarId: 'sol' }],
    ['con apodo largo', { nickname: 'a'.repeat(21), avatarId: 'sol' }],
    ['con avatar desconocido', { nickname: 'Ana', avatarId: 'otro' }],
  ])('devuelve null %s (se vuelve a pedir el Prólogo)', (_name, data) => {
    expect(parseProfile(data)).toBeNull();
  });
});
