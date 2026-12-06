import { expect, test } from '@playwright/test';
import {
  createTraveler,
  signInWithPastedLink,
  uniqueEmail,
  waitForServerCount,
  waitForServerDoc,
} from './helpers';

/**
 * T-025 · PLAN-04.2, 04.6: cuando el voto de Pepe completa la mayoría (2 de 2), la propuesta queda
 * Aprobada, se asienta una sola vez y el feed de Inicio lo cuenta. Cada persona en su navegador.
 */
test('la mayoría aprueba y el feed lo cuenta', async ({ browser, page, request }, testInfo) => {
  test.slow();
  const { baseURL } = testInfo.project.use;
  const olgaBrowser = await browser.browserType().launch();
  const olga = await (await olgaBrowser.newContext(baseURL ? { baseURL } : {})).newPage();

  await olga.goto('/login');
  await signInWithPastedLink(olga, request, uniqueEmail('olga-feed', testInfo.project.name));
  await olga.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(olga, 'Olga', 'Olas');
  await olga.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await olga.getByLabel('Nombre del grupo').fill('Feed');
  await olga.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(olga).toHaveURL(/\/g\/[^/]+\/home$/);
  const code = (await olga.getByText(/^Código de invitación: /).textContent())!.slice(-6);
  const home = new URL(olga.url()).pathname;
  const gid = home.split('/')[2]!;
  await olga.getByRole('link', { name: 'Wishlist' }).click();
  await olga.getByRole('link', { name: 'Nueva propuesta' }).click();
  await olga.getByLabel('¿Qué propones?').fill('Arashiyama');
  await olga.getByText('Naturaleza', { exact: true }).click();
  await olga.getByRole('button', { name: 'Proponer' }).first().click();
  await expect(olga).toHaveURL(/\/wishlist$/);
  await waitForServerDoc(request, `inviteCodes/${code}`);
  await waitForServerCount(request, `groups/${gid}/proposals`, 1);

  // Pepe se une y vota Quiero: 2 de 2.
  await page.goto(`/join/${code}`);
  await signInWithPastedLink(page, request, uniqueEmail('pepe-feed', testInfo.project.name));
  await createTraveler(page, 'Pepe', 'Montaña');
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  await page.getByRole('link', { name: 'Wishlist' }).click();
  await page
    .getByRole('group', { name: 'Tu voto para «Arashiyama»' })
    .getByRole('button', { name: /^Quiero/ })
    .click();

  // Los dos la ven Aprobada, y queda un solo evento en el feed aunque los dos clientes lo detecten.
  const item = (p: typeof page) =>
    p.getByRole('list', { name: 'Propuestas' }).locator(':scope > li').first();
  await expect(item(page)).toContainText('Aprobada');
  await expect(item(olga)).toContainText('Aprobada', { timeout: 15_000 });
  await waitForServerCount(request, `groups/${gid}/feed`, 1);

  await olga.getByRole('link', { name: 'Inicio' }).click();
  await expect(
    olga
      .getByRole('region', { name: 'Lo último del grupo' })
      .getByText('El grupo aprobó «Arashiyama»'),
  ).toBeVisible({ timeout: 15_000 });
  await olgaBrowser.close();
});
