import { describe, expect, it } from 'vitest';
import {
  buildJoinMember,
  buildNewGroup,
  CITIES,
  CITY_TBD,
  cityLabel,
  DEFAULT_TRIP_DAYS,
  INVALID_CODE_MESSAGE,
  JOIN_REJECTED_MESSAGE,
  validateGroupName,
  validateNickname,
} from './groups';

/** T-014 · ACC-01, S1, S2, S3. */
describe('validateGroupName', () => {
  it('limpia espacios y acepta hasta 40 caracteres', () => {
    expect(validateGroupName('  Japón   2027 ')).toEqual({ ok: true, value: 'Japón 2027' });
    expect(validateGroupName('旅'.repeat(40))).toEqual({ ok: true, value: '旅'.repeat(40) });
  });

  it('rechaza vacío y demasiado largo, con mensajes que dicen qué hacer', () => {
    expect(validateGroupName('   ')).toEqual({
      ok: false,
      error: 'Escribe un nombre para el grupo.',
    });
    expect(validateGroupName('a'.repeat(41))).toEqual({
      ok: false,
      error: 'Usa máximo 40 caracteres.',
    });
  });
});

describe('validateNickname (ACC-03.3: 2 a 20 caracteres)', () => {
  it.each([
    ['Jo', true],
    ['  Johan  ', true],
    ['J', false],
    ['a'.repeat(20), true],
    ['a'.repeat(21), false],
    ['ナオ', true], // cuenta caracteres, no bytes
  ])('"%s" → %s', (raw, ok) => {
    expect(validateNickname(raw).ok).toBe(ok);
  });
});

describe('buildNewGroup (T-014)', () => {
  const input = {
    name: ' Japón 2027 ',
    creatorUid: 'ana',
    nickname: 'Ana',
    avatarId: 'zorro-1',
    inviteCode: 'K7MPQ2',
  };

  it('arma el grupo con el viaje por defecto y al creador como organizador', () => {
    expect(buildNewGroup(input)).toEqual({
      ok: true,
      value: {
        group: {
          name: 'Japón 2027',
          inviteCode: 'K7MPQ2',
          memberCount: 1,
          ownerIds: ['ana'],
          settings: { majority: null, guestsEnabled: false },
          trip: {
            durationDays: DEFAULT_TRIP_DAYS,
            cityIds: ['tokyo', 'hakone', 'kyoto', 'nara', 'osaka', 'hiroshima'],
            startDate: null,
            currency: 'JPY',
            planningRate: null,
          },
        },
        owner: { role: 'owner', nickname: 'Ana', avatarId: 'zorro-1', status: 'active' },
      },
    });
    expect(DEFAULT_TRIP_DAYS).toBe(15);
  });

  it('propaga los errores de nombre y apodo', () => {
    expect(buildNewGroup({ ...input, name: '' })).toMatchObject({ ok: false });
    expect(buildNewGroup({ ...input, nickname: 'A' })).toEqual({
      ok: false,
      error: 'Usa al menos 2 caracteres.',
    });
  });

  it('exige sesión', () => {
    expect(buildNewGroup({ ...input, creatorUid: '' })).toEqual({
      ok: false,
      error: 'Necesitas iniciar sesión para crear el grupo.',
    });
  });
});

describe('ciudades', () => {
  it('nombra cada ciudad del Anexo A y "Por definir"', () => {
    expect(CITIES.map((c) => cityLabel(c.id))).toEqual([
      'Tokio',
      'Hakone',
      'Kioto',
      'Nara',
      'Osaka',
      'Hiroshima y Miyajima',
    ]);
    expect(cityLabel(CITY_TBD)).toBe('Por definir');
    expect(cityLabel('kamakura')).toBe('kamakura'); // ciudad agregada por el grupo
  });
});

describe('buildJoinMember (T-015)', () => {
  it('siempre une como miembro, nunca como organizador', () => {
    expect(buildJoinMember({ nickname: '  Beto ', avatarId: 'zorro-2' })).toEqual({
      ok: true,
      value: { role: 'member', nickname: 'Beto', avatarId: 'zorro-2', status: 'active' },
    });
  });

  it('valida el apodo', () => {
    expect(buildJoinMember({ nickname: 'B', avatarId: 'z' })).toEqual({
      ok: false,
      error: 'Usa al menos 2 caracteres.',
    });
  });

  it('los mensajes de error no revelan si el grupo existe (ACC-02.4)', () => {
    expect(INVALID_CODE_MESSAGE).toBe('Código inválido o vencido.');
    expect(JOIN_REJECTED_MESSAGE).toMatch(/código nuevo/);
  });
});
