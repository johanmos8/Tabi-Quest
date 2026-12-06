import { describe, expect, it } from 'vitest';
import { contrastRatio, parseHex } from './contrast';

describe('contrastRatio', () => {
  it('negro sobre blanco = 21:1', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 1);
  });
  it('es simétrico y 1:1 con el mismo color', () => {
    expect(contrastRatio('#1f2a44', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#1f2a44'));
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1);
  });
  it('rechaza colores inválidos', () => {
    expect(() => parseHex('rojo')).toThrow('Color inválido');
  });
});
