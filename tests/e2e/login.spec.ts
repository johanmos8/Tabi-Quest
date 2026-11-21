import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * T-012 · ACC-03.1, ACC-03.2 y T-013 · ACC-03.3: login por enlace mágico contra el emulador de Auth (`pnpm e2e` lo levanta).
 * Se usa el camino de iPhone: pegar el enlace en la app. El emulador no envía correos; el enlace se toma
 * de su API REST, como si la persona lo copiara del correo.
 */
const AUTH = 'http://127.0.0.1:9099';
const EMULATOR_PROJECT = 'demo-tabi-quest';

async function lastLinkFor(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.get(`${AUTH}/emulator/v1/projects/${EMULATOR_PROJECT}/oobCodes`);
  const { oobCodes } = (await res.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[];
  };
  const link = oobCodes.filter((c) => c.email === email && c.requestType === 'EMAIL_SIGNIN').at(-1);
  if (!link) throw new Error(`El emulador no tiene enlace para ${email}`);
  return link.oobLink;
}

test('entra con el enlace pegado, crea su viajero, sigue con sesión al recargar y cierra sesión', async ({
  page,
  request,
}, testInfo) => {
  // Un correo por proyecto (Android, iPhone), porque corren en paralelo contra el mismo emulador.
  const email = `ana.${testInfo.project.name}.${Date.now()}@gmail.com`;

  // Una pantalla del grupo sin sesión manda al login.
  await page.goto('/g/vista-previa/wishlist');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();

  await page.getByLabel('Correo').fill(email);
  await page.getByRole('button', { name: 'Enviarme el enlace' }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();

  const link = await lastLinkFor(request, email);
  await page.getByLabel('Pega aquí el enlace que te llegó').fill(link);
  await page.getByRole('button', { name: 'Entrar con el enlace' }).click();

  // T-013: la primera vez pasa por el Prólogo (apodo y avatar) y después vuelve adonde iba.
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole('heading', { name: 'Crea tu viajero' })).toBeVisible();
  await page.getByLabel('Apodo').fill('Ana viajera');
  await page.getByText('Montaña').click();
  await page.getByRole('button', { name: 'Empezar el viaje' }).click();

  await expect(page).toHaveURL(/\/g\/vista-previa\/wishlist$/);
  await expect(page.getByRole('heading', { name: 'Wishlist' })).toBeVisible();

  // ACC-03.2: la sesión sobrevive a recargar.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Wishlist' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText('Ana viajera')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Montaña' })).toBeVisible();

  // design §4.2: cerrar sesión vuelve a la portada sin sesión.
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible();
  await page.goto('/g/vista-previa/home');
  await expect(page).toHaveURL(/\/login$/);
});
