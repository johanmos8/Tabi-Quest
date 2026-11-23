import { expect, type APIRequestContext, type Page } from '@playwright/test';

/** Emulador de Auth que levanta `pnpm e2e` (proyecto demo, sin cuentas reales). */
const AUTH = 'http://127.0.0.1:9099';
const EMULATOR_PROJECT = 'demo-tabi-quest';
const FIRESTORE = 'http://127.0.0.1:8080';

/** Último enlace de inicio de sesión que el emulador "envió" a `email` (no manda correos de verdad). */
export async function lastLinkFor(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.get(`${AUTH}/emulator/v1/projects/${EMULATOR_PROJECT}/oobCodes`);
  const { oobCodes } = (await res.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[];
  };
  const link = oobCodes.filter((c) => c.email === email && c.requestType === 'EMAIL_SIGNIN').at(-1);
  if (!link) throw new Error(`El emulador no tiene enlace para ${email}`);
  return link.oobLink;
}

/** Correo único por proyecto (Android, iPhone) y corrida: corren en paralelo contra el mismo emulador. */
export function uniqueEmail(name: string, project: string): string {
  return `${name}.${project}.${Date.now()}@gmail.com`;
}

/** Desde la pantalla de login: pide el enlace y lo pega (el camino de la PWA en iPhone, ADR-003). */
export async function signInWithPastedLink(page: Page, request: APIRequestContext, email: string) {
  // Arranque en frío (service worker + chunk de Firebase) con varios navegadores en paralelo: más margen.
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Correo').fill(email);
  await page.getByRole('button', { name: 'Enviarme el enlace' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
  await page.getByLabel('Pega aquí el enlace que te llegó').fill(await lastLinkFor(request, email));
  await page.getByRole('button', { name: 'Entrar con el enlace' }).click();
}

/** En el Prólogo: apodo y avatar. */
export async function createTraveler(page: Page, nickname: string, avatarLabel: string) {
  await expect(page.getByRole('heading', { name: 'Crea tu viajero' })).toBeVisible();
  await page.getByLabel('Apodo').fill(nickname);
  await page.getByText(avatarLabel).click();
  await page.getByRole('button', { name: 'Empezar el viaje' }).click();
}

/** Espera a que un documento llegue al servidor (el emulador acepta "owner" para saltarse las reglas). */
export async function waitForServerDoc(request: APIRequestContext, path: string): Promise<void> {
  const url = `${FIRESTORE}/v1/projects/${EMULATOR_PROJECT}/databases/(default)/documents/${path}`;
  await expect
    .poll(async () =>
      (await request.get(url, { headers: { Authorization: 'Bearer owner' } })).status(),
    )
    .toBe(200);
}

/** Espera a que una colección tenga `count` documentos en el servidor (p. ej. antes de cerrar un navegador). */
export async function waitForServerCount(
  request: APIRequestContext,
  path: string,
  count: number,
): Promise<void> {
  const url = `${FIRESTORE}/v1/projects/${EMULATOR_PROJECT}/databases/(default)/documents/${path}`;
  await expect
    .poll(
      async () => {
        const res = await request.get(url, { headers: { Authorization: 'Bearer owner' } });
        const body = (await res.json()) as { documents?: unknown[] };
        return body.documents?.length ?? 0;
      },
      { timeout: 20_000 },
    )
    .toBe(count);
}
