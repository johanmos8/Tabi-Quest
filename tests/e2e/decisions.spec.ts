import { expect, test } from '@playwright/test';
import {
  createTraveler,
  signInWithPastedLink,
  uniqueEmail,
  waitForServerCount,
  waitForServerDoc,
} from './helpers';

/**
 * T-030 · PLAN-08.1, 08.2: Olga crea una decisión y vota; Pepe la ve, vota, y Olga ve el conteo y que no
 * falta nadie sin recargar. Cada persona en su navegador.
 */
test('crear una decisión y votarla entre dos', async ({ browser, page, request }, testInfo) => {
  test.slow();
  const { baseURL } = testInfo.project.use;
  const olgaBrowser = await browser.browserType().launch();
  const olga = await (await olgaBrowser.newContext(baseURL ? { baseURL } : {})).newPage();

  await olga.goto('/login');
  await signInWithPastedLink(olga, request, uniqueEmail('olga-dec', testInfo.project.name));
  await olga.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(olga, 'Olga', 'Olas');
  await olga.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await olga.getByLabel('Nombre del grupo').fill('Decidimos');
  await olga.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(olga).toHaveURL(/\/g\/[^/]+\/home$/);
  const code = (await olga.getByText(/^Código de invitación: /).textContent())!.slice(-6);
  const gid = new URL(olga.url()).pathname.split('/')[2]!;
  await waitForServerDoc(request, `inviteCodes/${code}`);

  await olga.getByRole('link', { name: 'Decisiones' }).click();
  await olga.getByRole('link', { name: 'Nueva decisión' }).click();
  await olga.getByLabel('¿Qué hay que decidir?').fill('¿Dónde dormimos?');
  await olga.getByLabel('Opción 1').fill('Hotel');
  await olga.getByLabel('Opción 2').fill('Ryokan');
  await olga.getByRole('button', { name: 'Crear decisión' }).click();
  await expect(olga).toHaveURL(/\/decisions$/);
  // Llegó al servidor: las reglas reales aceptan lo que escribe el formulario.
  await waitForServerCount(request, `groups/${gid}/decisions`, 1);
  await olga.getByRole('button', { name: /^Hotel/ }).click();
  await expect(olga.getByText('1 de 1 votaron')).toBeVisible();

  await page.goto(`/join/${code}`);
  await signInWithPastedLink(page, request, uniqueEmail('pepe-dec', testInfo.project.name));
  await createTraveler(page, 'Pepe', 'Montaña');
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  await page.getByRole('link', { name: 'Decisiones' }).click();
  await expect(page.getByRole('button', { name: /^Hotel\s*1 voto$/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(olga.getByText('Falta por votar: Pepe')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Ryokan/ }).click();

  await expect(olga.getByText('2 de 2 votaron')).toBeVisible({ timeout: 15_000 });
  await expect(olga.getByText('Ya votaron todos.')).toBeVisible();
  await expect(olga.getByRole('button', { name: /^Ryokan\s*1 voto$/ })).toBeVisible();
  // El botón flotante no desborda ni tapa: la página no se desplaza en horizontal.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await olgaBrowser.close();
});
