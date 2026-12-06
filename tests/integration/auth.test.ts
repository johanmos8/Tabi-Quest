import { deleteApp } from 'firebase/app';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import type { AuthRepository, SessionUser } from '../../src/data/index';
import { DataError } from '../../src/data/subscription';

/**
 * T-012 · ACC-03.1, ADR-003: el login por enlace mágico de punta a punta contra el emulador de Auth.
 * El emulador no envía correos: deja los enlaces en su API REST (`oobCodes`), de donde los toma el test
 * como si la persona los copiara del correo.
 */
const PROJECT_ID = 'demo-tabi-quest-auth';
/**
 * El emulador de Auth guarda las cuentas y los enlaces bajo el proyecto con que se levantó (`--project`),
 * no bajo el projectId del cliente: la API key no identifica proyecto.
 */
const EMULATOR_PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-tabi-quest';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
const host = authHost.split(':')[0] ?? '127.0.0.1';
const CONTINUE_URL = 'http://localhost:4173/login';

let services: FirebaseServices;
let auth: AuthRepository;

beforeAll(() => {
  services = initFirebase(
    readFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: PROJECT_ID, VITE_FIREBASE_EMULATOR_HOST: host }),
    { persistence: false, appName: 'auth-test' },
  );
  auth = createFirebaseRepositories(services).auth;
});

afterAll(async () => {
  await deleteApp(services.app).catch(() => undefined);
});

/** Último enlace de inicio de sesión que el emulador "envió" a `email`. */
async function lastLinkFor(email: string): Promise<string> {
  const res = await fetch(`http://${authHost}/emulator/v1/projects/${EMULATOR_PROJECT}/oobCodes`);
  const { oobCodes } = (await res.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[];
  };
  const link = oobCodes.filter((c) => c.email === email && c.requestType === 'EMAIL_SIGNIN').at(-1);
  if (!link) throw new Error(`El emulador no tiene enlace para ${email}`);
  return link.oobLink;
}

/** Siguiente valor de sesión que cumpla `predicate`. */
function nextSession(predicate: (u: SessionUser | null) => boolean): Promise<SessionUser | null> {
  return new Promise((resolve, reject) => {
    const stop = auth.subscribe({
      next: (user) => {
        if (predicate(user)) {
          setTimeout(() => stop());
          resolve(user);
        }
      },
      error: reject,
    });
  });
}

describe('login por enlace mágico (emulador de Auth)', () => {
  it('sin sesión, la suscripción emite null', async () => {
    expect(await nextSession(() => true)).toBeNull();
  });

  it('envía el enlace, lo reconoce y entra con él; la suscripción emite el usuario', async () => {
    await auth.sendEmailLink('ana@gmail.com', CONTINUE_URL);
    const link = await lastLinkFor('ana@gmail.com');

    expect(await auth.isEmailLink(link)).toBe(true);
    expect(await auth.isEmailLink('https://maps.app.goo.gl/abc')).toBe(false);

    const signedIn = nextSession((u) => u !== null);
    const user = await auth.completeEmailLink('ana@gmail.com', link);
    expect(user.email).toBe('ana@gmail.com');
    expect((await signedIn)?.uid).toBe(user.uid);
  });

  it('el mismo enlace no sirve dos veces', async () => {
    await auth.sendEmailLink('beto@icloud.com', CONTINUE_URL);
    const link = await lastLinkFor('beto@icloud.com');
    await auth.completeEmailLink('beto@icloud.com', link);

    const reused = auth.completeEmailLink('beto@icloud.com', link);
    await expect(reused).rejects.toBeInstanceOf(DataError);
    await expect(reused).rejects.toMatchObject({ code: 'invalid-argument' });
  });

  it('un enlace para otro correo no sirve', async () => {
    await auth.sendEmailLink('carla@gmail.com', CONTINUE_URL);
    const link = await lastLinkFor('carla@gmail.com');
    await expect(auth.completeEmailLink('otra@gmail.com', link)).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('cerrar sesión emite null', async () => {
    const signedOut = nextSession((u) => u === null);
    await auth.signOut();
    expect(await signedOut).toBeNull();
  });
});
