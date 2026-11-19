// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECT_ID, readFirebaseConfig } from './config';

/** T-007: sin proyecto real se usa el proyecto demo en el emulador; con proyecto real, producción. */
describe('readFirebaseConfig', () => {
  it('sin variables usa el proyecto demo y el emulador local', () => {
    expect(readFirebaseConfig({})).toEqual({
      options: {
        projectId: DEMO_PROJECT_ID,
        apiKey: 'demo-api-key',
        authDomain: 'demo-tabi-quest.firebaseapp.com',
      },
      emulator: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 },
    });
  });

  it('con proyecto real usa producción, sin emulador', () => {
    const config = readFirebaseConfig({
      VITE_FIREBASE_PROJECT_ID: ' tabi-quest-2027-ab12c ',
      VITE_FIREBASE_API_KEY: 'AIza-ejemplo',
      VITE_FIREBASE_AUTH_DOMAIN: 'tabi-quest-2027-ab12c.web.app',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    });
    expect(config).toEqual({
      options: {
        projectId: 'tabi-quest-2027-ab12c',
        apiKey: 'AIza-ejemplo',
        authDomain: 'tabi-quest-2027-ab12c.web.app',
        appId: '1:123:web:abc',
      },
      emulator: null,
    });
  });

  it('con proyecto real y VITE_FIREBASE_EMULATOR=1 usa el emulador', () => {
    const config = readFirebaseConfig({
      VITE_FIREBASE_PROJECT_ID: 'tabi-quest-2027-ab12c',
      VITE_FIREBASE_API_KEY: 'AIza-ejemplo',
      VITE_FIREBASE_EMULATOR: '1',
      VITE_FIREBASE_EMULATOR_HOST: '192.168.1.20',
    });
    expect(config.emulator).toEqual({ host: '192.168.1.20', firestorePort: 8080, authPort: 9099 });
    expect(config.options.authDomain).toBe('tabi-quest-2027-ab12c.firebaseapp.com');
  });

  it('un proyecto real sin clave falla con un mensaje que dice qué hacer', () => {
    expect(() => readFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: 'tabi-quest-2027' })).toThrow(
      /VITE_FIREBASE_API_KEY.*docs\/setup\.md/,
    );
  });

  it('valores vacíos cuentan como ausentes', () => {
    expect(
      readFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: '  ', VITE_FIREBASE_APP_ID: '' }),
    ).toEqual(readFirebaseConfig({}));
  });
});
