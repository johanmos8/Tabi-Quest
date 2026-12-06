import { expect, test, type Page } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail } from './helpers';

/** T-024 · PLAN-05.1: filtrar la wishlist por Kioto + Comida, y que el filtro sobreviva a recargar. */
async function propose(page: Page, title: string, category: string, city: string) {
  // Con el botón, sin recargar (design §5.1: recargar justo después de escribir, en WebKit).
  await page.getByRole('link', { name: 'Nueva propuesta' }).click();
  await page.getByLabel('¿Qué propones?').fill(title);
  await page.getByText(category, { exact: true }).click();
  await page.getByRole('group', { name: 'Ciudad' }).getByText(city, { exact: true }).click();
  await page.getByRole('button', { name: 'Proponer' }).first().click();
  await expect(page).toHaveURL(/\/wishlist$/);
}

test('filtra Kioto + Comida', async ({ page, request }, testInfo) => {
  // Login, grupo y tres propuestas: en iPhone con todo en paralelo no caben en 30 s.
  test.slow();
  await page.goto('/login');
  await signInWithPastedLink(page, request, uniqueEmail('uma', testInfo.project.name));
  await page.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(page, 'Uma', 'Damero');
  await page.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await page.getByLabel('Nombre del grupo').fill('Filtros');
  await page.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(page).toHaveURL(/\/g\/[^/]+\/home$/);
  await page.getByRole('link', { name: 'Wishlist' }).click();

  await propose(page, 'Nishiki Market', 'Comida', 'Kioto');
  await propose(page, 'Kinkaku-ji', 'Templo o santuario', 'Kioto');
  await propose(page, 'Takoyaki', 'Comida', 'Osaka');

  const items = page.getByRole('list', { name: 'Propuestas' }).locator(':scope > li');
  await expect(items).toHaveCount(3);

  await page.getByText('Filtros y orden').click();
  await page.getByRole('group', { name: 'Ciudad' }).getByText('Kioto', { exact: true }).click();
  await page.getByRole('group', { name: 'Categoría' }).getByText('Comida', { exact: true }).click();

  await expect(items).toHaveCount(1);
  await expect(items).toContainText('Nishiki Market');
  await expect(page.getByText('1 de 3 propuestas', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/ciudad=kyoto&categoria=food/);

  // Los filtros están en la URL: recargar los conserva.
  await page.reload();
  await expect(items).toHaveCount(1, { timeout: 15_000 });
  await expect(items).toContainText('Nishiki Market');
});
