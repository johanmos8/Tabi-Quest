import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail, waitForServerDoc } from './helpers';

/**
 * T-015 · ACC-02.2, ACC-02.3: quien abre el link de invitación sin sesión inicia sesión, crea su viajero
 * y queda en el grupo sin volver a escribir el código.
 */
test('el link de invitación lleva al login y al volver une al grupo', async ({
  browser,
  page,
  request,
}, testInfo) => {
  // Dos personas, dos inicios de sesión: más tiempo que el límite de 30 s por prueba.
  test.slow();
  // La organizadora crea el grupo en otro navegador (otro contexto, otra sesión).
  const { baseURL } = testInfo.project.use;
  const organizer = await browser.newContext(baseURL ? { baseURL } : {});
  const olga = await organizer.newPage();
  await olga.goto('/login');
  await signInWithPastedLink(olga, request, uniqueEmail('olga-org', testInfo.project.name));
  await olga.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(olga, 'Olga', 'Olas');
  await olga.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await olga.getByLabel('Nombre del grupo').fill('Los 6 a Japón');
  await olga.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(olga).toHaveURL(/\/g\/[^/]+\/home$/);
  const groupPath = new URL(olga.url()).pathname;
  const toast = olga.getByText(/^Código de invitación: [2-9A-HJKMNP-Z]{6}$/);
  const code = (await toast.textContent())!.slice(-6);
  // Unirse necesita que el grupo esté en el servidor, no solo en la caché de Olga.
  await waitForServerDoc(request, `inviteCodes/${code}`);
  await organizer.close();

  // Pepe abre el link en su teléfono, sin sesión.
  await page.goto(`/join/${code}`);
  await expect(page).toHaveURL(/\/login$/);
  await signInWithPastedLink(page, request, uniqueEmail('pepe', testInfo.project.name));
  await expect(page).toHaveURL(/\/onboarding$/);
  await createTraveler(page, 'Pepe', 'Montaña');

  await expect(page).toHaveURL(new RegExp(`${groupPath}$`), { timeout: 15_000 });
  await expect(page.getByText('¡Te uniste al grupo!', { exact: true })).toBeVisible();

  // La próxima vez la app abre en el grupo.
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`${groupPath}$`), { timeout: 15_000 });
});
