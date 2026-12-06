import { describe, expect, it } from 'vitest';
import { extractLink, isValidEmail, normalizeEmail } from './auth';

describe('normalizeEmail', () => {
  it('recorta espacios y pasa a minúsculas', () => {
    expect(normalizeEmail('  Ana.Perez@Gmail.com ')).toBe('ana.perez@gmail.com');
  });
});

describe('isValidEmail', () => {
  it.each(['ana@gmail.com', ' Beto@icloud.com ', 'c.d+viaje@correo.com.co'])('acepta %s', (e) => {
    expect(isValidEmail(e)).toBe(true);
  });

  it.each(['', 'ana', 'ana@', 'ana@gmail', 'ana@gmail.c', 'ana perez@gmail.com', '@gmail.com'])(
    'rechaza "%s"',
    (e) => {
      expect(isValidEmail(e)).toBe(false);
    },
  );

  it('rechaza correos de más de 254 caracteres', () => {
    expect(isValidEmail(`${'a'.repeat(250)}@b.co`)).toBe(false);
  });
});

describe('extractLink', () => {
  const link = 'https://tabi-quest.web.app/__/auth/action?mode=signIn&oobCode=abc&apiKey=x';

  it('devuelve el enlace tal cual', () => {
    expect(extractLink(link)).toBe(link);
  });

  it('lo encuentra con texto alrededor, comillas o saltos de línea', () => {
    expect(extractLink(`Entra aquí:\n"${link}"\nGracias`)).toBe(link);
  });

  it('quita la puntuación de fin de frase', () => {
    expect(extractLink(`Usa este enlace: ${link}.`)).toBe(link);
    expect(extractLink(`(${link})`)).toBe(link);
  });

  it('acepta http (el emulador genera enlaces http)', () => {
    expect(extractLink('http://127.0.0.1:9099/emulator/action?mode=signIn')).toBe(
      'http://127.0.0.1:9099/emulator/action?mode=signIn',
    );
  });

  it('devuelve null si no hay enlace', () => {
    expect(extractLink('no tengo el enlace')).toBeNull();
    expect(extractLink('ftp://algo.com/x')).toBeNull();
  });
});
