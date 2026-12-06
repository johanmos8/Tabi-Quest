// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { UA } from '../../test/userAgents';
import { detectInstallPlatform, isStandaloneDisplay } from './platform';

/** T-034: user agents reales de los teléfonos del grupo (src/test/userAgents.ts). */

describe('detectInstallPlatform', () => {
  it.each([
    ['iPhone con Safari', UA.iphoneSafari, 0, 'ios-safari'],
    ['iPhone con Chrome', UA.iphoneChrome, 5, 'ios-other'],
    ['iPhone con Firefox', UA.iphoneFirefox, 5, 'ios-other'],
    ['iPad (se presenta como Mac, pero es táctil)', UA.ipadOs, 5, 'ios-safari'],
    ['Mac de verdad (sin pantalla táctil)', UA.ipadOs, 0, 'other'],
    ['Android con Chrome', UA.androidChrome, 5, 'android'],
    ['Android con Samsung Internet', UA.androidSamsung, 5, 'android'],
    ['Windows', UA.windowsChrome, 0, 'other'],
  ] as const)('%s → %s', (_name, ua, touch, expected) => {
    expect(detectInstallPlatform(ua, touch)).toBe(expected);
  });

  it('sin pantalla táctil informada asume 0', () => {
    expect(detectInstallPlatform(UA.ipadOs)).toBe('other');
  });
});

describe('isStandaloneDisplay', () => {
  const media = (matches: boolean) => () => ({ matches });

  it('iOS instalado (navigator.standalone)', () => {
    expect(isStandaloneDisplay(media(false), true)).toBe(true);
  });

  it('display-mode standalone', () => {
    expect(isStandaloneDisplay(media(true), undefined)).toBe(true);
  });

  it('en el navegador normal no está instalada', () => {
    expect(isStandaloneDisplay(media(false), false)).toBe(false);
  });

  it('sin matchMedia no se asume instalada', () => {
    expect(isStandaloneDisplay(undefined, undefined)).toBe(false);
  });
});
