import { describe, expect, it } from 'vitest';
import {
  generateInviteCode,
  INVITE_ALPHABET,
  INVITE_CODE_LENGTH,
  isValidInviteCode,
  normalizeInviteCode,
  invitePath,
  inviteShareText,
} from './inviteCode';

describe('generateInviteCode', () => {
  it('genera 6 caracteres del alfabeto sin ambiguos', () => {
    for (let i = 0; i < 1000; i++) {
      const code = generateInviteCode();
      expect(code).toHaveLength(INVITE_CODE_LENGTH);
      expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    }
  });

  it('nunca usa 0, O, 1, I ni L', () => {
    expect(INVITE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('descarta bytes que sesgarían la distribución', () => {
    // 248 = primer byte rechazado con 31 símbolos (256 - 256 % 31). Luego 0 → '2', 1 → '3'...
    let call = 0;
    const fake = (buf: Uint8Array<ArrayBuffer>) => {
      buf.fill(call++ === 0 ? 255 : 0);
      if (call === 2) buf.set([248, 0, 1, 2, 3, 4, 5]);
      return buf;
    };
    expect(generateInviteCode(fake)).toBe('234567');
  });

  it('distribución aproximadamente uniforme en 10k códigos', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 10_000; i++) {
      for (const ch of generateInviteCode()) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    const expected = (10_000 * INVITE_CODE_LENGTH) / INVITE_ALPHABET.length;
    expect(counts.size).toBe(INVITE_ALPHABET.length);
    for (const c of counts.values()) {
      expect(c).toBeGreaterThan(expected * 0.85);
      expect(c).toBeLessThan(expected * 1.15);
    }
  });
});

describe('normalizeInviteCode / isValidInviteCode', () => {
  it('acepta minúsculas, espacios y guiones', () => {
    expect(normalizeInviteCode(' ab3-k9 x ')).toBe('AB3K9X');
    expect(isValidInviteCode('ab3-k9x')).toBe(true);
  });

  it('rechaza longitud incorrecta o símbolos ambiguos', () => {
    expect(isValidInviteCode('AB3K9')).toBe(false);
    expect(isValidInviteCode('AB3K9XZ')).toBe(false);
    expect(isValidInviteCode('AB0K9X')).toBe(false);
    expect(isValidInviteCode('ABLK9X')).toBe(false);
  });
});

describe('link y mensaje de invitación (T-016)', () => {
  it('el link lleva a /join con el código', () => {
    expect(invitePath('K7MPQ2')).toBe('/join/K7MPQ2');
  });

  it('el mensaje para WhatsApp trae el grupo, el link y el código', () => {
    const text = inviteShareText('Los 6 a Japón', 'https://x.app/join/K7MPQ2', 'K7MPQ2');
    expect(text).toContain('«Los 6 a Japón»');
    expect(text).toContain('https://x.app/join/K7MPQ2');
    expect(text).toContain('código K7MPQ2');
  });
});
