import { devices, expect, test, type Page } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail, waitForServerDoc } from './helpers';

/**
 * T-027 · NFR-04: lo que hace un miembro le llega al otro en ≤ 3 s sin recargar.
 * Cruza los dos motores: en el proyecto `android` Ana está en Chromium (Pixel 7) y Beto en WebKit
 * (iPhone 14); en el proyecto `iphone`, al revés. Cada persona en su propio navegador (design §5.1, E2E).
 */
const REALTIME_MS = 3_000;
const TITLE = 'Mercado de Nishiki';

const item = (p: Page) =>
  p.getByRole('list', { name: 'Propuestas' }).locator(':scope > li').filter({ hasText: TITLE });

test('tiempo real entre Android e iPhone: la propuesta y el voto llegan en ≤ 3 s', async ({
  page: ana,
  playwright,
  request,
}, testInfo) => {
  test.slow();
  const { baseURL } = testInfo.project.use;
  const otherIsWebKit = testInfo.project.name === 'android';
  const engine = otherIsWebKit ? playwright.webkit : playwright.chromium;
  const device = otherIsWebKit ? devices['iPhone 14'] : devices['Pixel 7'];
  const betoBrowser = await engine.launch();
  const beto = await (
    await betoBrowser.newContext({
      ...device,
      locale: 'es-CO',
      timezoneId: 'America/Bogota',
      ...(baseURL ? { baseURL } : {}),
    })
  ).newPage();

  // Ana crea el grupo.
  await ana.goto('/login');
  await signInWithPastedLink(ana, request, uniqueEmail('ana-rt', testInfo.project.name));
  await ana.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(ana, 'Ana', 'Olas');
  await ana.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await ana.getByLabel('Nombre del grupo').fill('Tiempo real');
  await ana.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(ana).toHaveURL(/\/g\/[^/]+\/home$/);
  const code = (await ana.getByText(/^Código de invitación: /).textContent())!.slice(-6);
  await waitForServerDoc(request, `inviteCodes/${code}`);

  // Beto se une y se queda mirando la Wishlist, todavía vacía.
  await beto.goto(`/join/${code}`);
  await signInWithPastedLink(beto, request, uniqueEmail('beto-rt', testInfo.project.name));
  await createTraveler(beto, 'Beto', 'Montaña');
  await expect(beto).toHaveURL(/\/home$/, { timeout: 15_000 });
  await beto.getByRole('link', { name: 'Wishlist' }).click();
  await expect(beto.getByRole('heading', { name: 'Wishlist' })).toBeVisible();

  // Ana propone; Beto la ve sin recargar.
  await ana.getByRole('link', { name: 'Wishlist' }).click();
  await ana.getByRole('link', { name: 'Nueva propuesta' }).click();
  await ana.getByLabel('¿Qué propones?').fill(TITLE);
  await ana.getByText('Comida', { exact: true }).click();
  await ana.getByRole('button', { name: 'Proponer' }).first().click();
  const proposedAt = Date.now();
  await expect(item(beto)).toBeVisible({ timeout: REALTIME_MS });
  testInfo.annotations.push({ type: 'propuesta', description: `${Date.now() - proposedAt} ms` });

  // Beto vota Paso; Ana ve el voto sin recargar.
  await expect(ana).toHaveURL(/\/wishlist$/);
  await expect(item(ana).getByText(/1 de 2 votaron/)).toBeVisible({ timeout: 15_000 });
  await item(beto)
    .getByRole('group', { name: `Tu voto para «${TITLE}»` })
    .getByRole('button', { name: /^Paso/ })
    .click();
  const votedAt = Date.now();
  await expect(item(ana).getByText(/2 de 2 votaron/)).toBeVisible({ timeout: REALTIME_MS });
  testInfo.annotations.push({ type: 'voto', description: `${Date.now() - votedAt} ms` });
  await expect(item(ana).getByText('Puntaje 0')).toBeVisible();

  await betoBrowser.close();
});
