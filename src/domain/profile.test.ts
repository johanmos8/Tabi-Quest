import { describe, expect, it } from 'vitest';
import {
  AVATAR_IDS,
  AVATARS,
  avatarLabel,
  CHOOSE_AVATAR_MESSAGE,
  isAvatarId,
  suggestNickname,
  validateProfile,
} from './profile';

describe('avatares (SKIN-04)', () => {
  it('son 12, con ids únicos y nombre en español', () => {
    expect(AVATARS).toHaveLength(12);
    expect(new Set(AVATAR_IDS).size).toBe(12);
    for (const a of AVATARS) expect(a.label.length).toBeGreaterThan(2);
  });

  it('reconoce solo ids de la lista', () => {
    expect(isAvatarId('sakura')).toBe(true);
    expect(isAvatarId('pikachu')).toBe(false);
    expect(isAvatarId(null)).toBe(false);
    expect(isAvatarId(3)).toBe(false);
  });

  it('da el nombre legible', () => {
    expect(avatarLabel('nami')).toBe('Olas');
  });
});

describe('validateProfile (ACC-03.3)', () => {
  it('acepta apodo de 2 a 20 caracteres y un avatar de la lista, con espacios limpios', () => {
    expect(validateProfile({ nickname: '  Ana   P ', avatarId: 'sol' })).toEqual({
      ok: true,
      value: { nickname: 'Ana P', avatarId: 'sol' },
    });
  });

  it('marca cada campo con su error', () => {
    expect(validateProfile({ nickname: 'A', avatarId: null })).toEqual({
      ok: false,
      errors: { nickname: 'Usa al menos 2 caracteres.', avatarId: CHOOSE_AVATAR_MESSAGE },
    });
    expect(validateProfile({ nickname: 'a'.repeat(21), avatarId: 'luna' })).toEqual({
      ok: false,
      errors: { nickname: 'Usa máximo 20 caracteres.' },
    });
    expect(validateProfile({ nickname: 'Beto', avatarId: 'otro' })).toEqual({
      ok: false,
      errors: { avatarId: CHOOSE_AVATAR_MESSAGE },
    });
  });

  it('cuenta emojis y tildes como un carácter', () => {
    expect(validateProfile({ nickname: '🦊é', avatarId: 'hoshi' }).ok).toBe(true);
  });
});

describe('suggestNickname', () => {
  it('usa el primer nombre de la cuenta de Google', () => {
    expect(suggestNickname('Ana María Pérez', 'ana@gmail.com')).toBe('Ana');
  });

  it('sin nombre, usa el correo antes de la @ y lo capitaliza', () => {
    expect(suggestNickname(null, 'beto.ramirez@icloud.com')).toBe('Beto');
    expect(suggestNickname('  ', 'carla_88@gmail.com')).toBe('Carla');
  });

  it('recorta a 20 caracteres y devuelve vacío si no hay nada', () => {
    expect(suggestNickname('a'.repeat(30), null)).toHaveLength(20);
    expect(suggestNickname(null, null)).toBe('');
    expect(suggestNickname(null, '@x.com')).toBe('');
  });
});
