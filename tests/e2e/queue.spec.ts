import { expect, test, type Page } from '@playwright/test';
import {
  createTraveler,
  signInWithPastedLink,
  uniqueEmail,
  waitForServerCount,
  waitForServerDoc,
} from './helpers';

/** T-023 · PLAN-03.4: "Por votar" de a una propuesta, con botón y con gesto, hasta quedar al día. */
/**
 * Con el botón "Nueva propuesta", como un usuario: navegar dentro de la app, no recargar. En WebKit una
 * recarga justo después de escribir deja a la página nueva como pestaña secundaria de Firestore un rato
 * (la anterior aún tiene la caché compartida) y lo pendiente tarda en subir (design §5.1).
 */
async function propose(page: Page, wishlist: string, title: string) {
  if (!page.url().endsWith(wishlist)) await page.goto(wishlist);
  await page.getByRole('link', { name: 'Nueva propuesta' }).click();
  await page.getByLabel('¿Qué propones?').fill(title);
  await page.getByText('Comida', { exact: true }).click();
  await page.getByRole('button', { name: 'Proponer' }).first().click();
  await expect(page).toHaveURL(new RegExp(`${wishlist}$`));
}

test('vota la cola de a una hasta "¡Estás al día!"', async ({
  browser,
  page,
  request,
}, testInfo) => {
  test.slow();
  const { baseURL } = testInfo.project.use;
  const olgaBrowser = await browser.browserType().launch();
  const olga = await (await olgaBrowser.newContext(baseURL ? { baseURL } : {})).newPage();

  await olga.goto('/login');
  await signInWithPastedLink(olga, request, uniqueEmail('olga-cola', testInfo.project.name));
  await olga.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(olga, 'Olga', 'Olas');
  await olga.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await olga.getByLabel('Nombre del grupo').fill('Cola');
  await olga.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(olga).toHaveURL(/\/g\/[^/]+\/home$/);
  const code = (await olga.getByText(/^Código de invitación: /).textContent())!.slice(-6);
  const wishlist = new URL(olga.url()).pathname.replace(/home$/, 'wishlist');
  await propose(olga, wishlist, 'Takoyaki en Dotonbori');
  await propose(olga, wishlist, 'Okonomiyaki');
  await waitForServerDoc(request, `inviteCodes/${code}`);
  // Que las dos propuestas lleguen al servidor antes de cerrar el navegador de Olga.
  const gid = wishlist.split('/')[2]!;
  await waitForServerCount(request, `groups/${gid}/proposals`, 2);
  await olgaBrowser.close();

  await page.goto(`/join/${code}`);
  await signInWithPastedLink(page, request, uniqueEmail('pepe-cola', testInfo.project.name));
  await createTraveler(page, 'Pepe', 'Montaña');
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  await page.goto(wishlist);
  await page.getByRole('link', { name: /Por votar.*Te faltan 2/ }).click();

  // La más antigua primero; con botón.
  await expect(page.getByRole('heading', { name: 'Takoyaki en Dotonbori' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Faltan 2');
  await page
    .getByRole('group', { name: 'Tu voto' })
    .getByRole('button', { name: 'Quiero' })
    .click();

  // La siguiente, deslizando a la izquierda (Paso).
  const card = page.getByRole('article', { name: 'Okonomiyaki' });
  await expect(card).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Falta 1');
  const box = (await card.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 20, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, y, { steps: 5 });
  await page.mouse.up();

  await expect(page.getByText('¡Estás al día!')).toBeVisible();

  // En la Wishlist quedaron los dos votos de Pepe.
  await page.getByRole('link', { name: 'Ver la wishlist' }).click();
  await expect(page.getByRole('link', { name: /Por votar/ })).toHaveCount(0);
  await expect(page.getByText('Puntaje +2')).toBeVisible();
  await expect(page.getByText('Puntaje 0')).toBeVisible();
});
