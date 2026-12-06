import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail } from './helpers';

/** T-026 · ITIN-08.1, 08.2, 08.4: la organizadora carga el ejemplo, lo ve para votar y lo quita. */
const seed = JSON.parse(readFileSync('src/content/seed-itinerary.json', 'utf8')) as {
  items: unknown[];
};
const TOTAL = seed.items.length;

test('carga el itinerario de ejemplo y lo quita con confirmación', async ({
  page,
  request,
}, testInfo) => {
  test.slow();
  await page.goto('/login');
  await signInWithPastedLink(page, request, uniqueEmail('vera', testInfo.project.name));
  await page.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(page, 'Vera', 'Relámpago');
  await page.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await page.getByLabel('Nombre del grupo').fill('Con ejemplo');
  await page.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(page).toHaveURL(/\/g\/[^/]+\/home$/);
  await page.getByRole('link', { name: 'Wishlist' }).click();

  await page.getByRole('button', { name: 'Cargar el itinerario de ejemplo' }).click();
  await expect(page.getByText(`Cargamos ${TOTAL} propuestas del ejemplo`).first()).toBeVisible({
    timeout: 15_000,
  });
  const items = page.getByRole('list', { name: 'Propuestas' }).locator(':scope > li');
  await expect(items).toHaveCount(TOTAL);
  await expect(items.first()).toContainText(/Del itinerario de ejemplo · Día \d+/);
  // Nadie las votó todavía, ni siquiera quien las cargó (ITIN-08.2).
  await expect(page.getByRole('link', { name: `Por votar Te faltan ${TOTAL}` })).toBeVisible();

  await page.getByRole('button', { name: 'Quitar el itinerario de ejemplo' }).click();
  await page.getByRole('button', { name: 'Sí, quitar el ejemplo' }).click();
  await expect(page.getByText(`Quitamos ${TOTAL} propuestas del ejemplo`).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Propón el primer lugar')).toBeVisible();
});
