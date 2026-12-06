import { expect, test, type Page } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail, waitForServerDoc } from './helpers';

/**
 * T-022 · PLAN-03.1–03.3, 03.5: la autora ya cuenta con su Quiero; otro miembro vota Paso y ella ve
 * el puntaje y quién votó qué sin recargar. Cada persona en su propio navegador (design §5.1, E2E).
 */
const bar = (page: Page) => page.getByRole('group', { name: 'Tu voto para «Templo Kiyomizu»' });

test('votar: el voto del otro llega en tiempo real con su avatar', async ({
  browser,
  page,
  request,
}, testInfo) => {
  // Dos personas, dos inicios de sesión: más tiempo que el límite de 30 s por prueba.
  test.slow();
  const { baseURL } = testInfo.project.use;
  const olgaBrowser = await browser.browserType().launch();
  const olga = await (await olgaBrowser.newContext(baseURL ? { baseURL } : {})).newPage();

  // Olga crea el grupo y propone.
  await olga.goto('/login');
  await signInWithPastedLink(olga, request, uniqueEmail('olga-vota', testInfo.project.name));
  await olga.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(olga, 'Olga', 'Olas');
  await olga.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await olga.getByLabel('Nombre del grupo').fill('Votamos');
  await olga.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(olga).toHaveURL(/\/g\/[^/]+\/home$/);
  const code = (await olga.getByText(/^Código de invitación: /).textContent())!.slice(-6);
  const wishlist = new URL(olga.url()).pathname.replace(/home$/, 'wishlist');
  await olga.goto(`${wishlist}/new`);
  await olga.getByLabel('¿Qué propones?').fill('Templo Kiyomizu');
  await olga.getByText('Templo o santuario', { exact: true }).click();
  await olga.getByRole('button', { name: 'Proponer' }).first().click();
  await expect(bar(olga).getByRole('button', { name: /^Quiero/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await waitForServerDoc(request, `inviteCodes/${code}`);

  // Pepe se une con el link y vota Paso.
  await page.goto(`/join/${code}`);
  await signInWithPastedLink(page, request, uniqueEmail('pepe-vota', testInfo.project.name));
  await createTraveler(page, 'Pepe', 'Montaña');
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  await page.goto(wishlist);
  await expect(page.getByText('Puntaje +1')).toBeVisible();
  await bar(page).getByRole('button', { name: /^Paso/ }).click();
  await expect(bar(page).getByRole('button', { name: /^Paso/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Olga lo ve sin recargar: puntaje 0 y Pepe en "Paso".
  await expect(olga.getByText('Puntaje 0')).toBeVisible({ timeout: 15_000 });
  await expect(olga.getByText(/2 de 2 votaron/)).toBeVisible();
  const who = olga.getByRole('list', { name: 'Quién votó qué' });
  await expect(who.getByRole('listitem').filter({ hasText: 'Paso:' })).toContainText('Pepe');
  await expect(who.getByRole('listitem').filter({ hasText: 'Quiero:' })).toContainText('Olga');

  // Pepe cambia de opinión: reemplaza, no acumula.
  await bar(page)
    .getByRole('button', { name: /^Quiero/ })
    .click();
  await expect(olga.getByText('Puntaje +2')).toBeVisible({ timeout: 15_000 });
  await olgaBrowser.close();
});
