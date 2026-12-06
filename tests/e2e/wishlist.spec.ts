import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail } from './helpers';

/** T-020 · PLAN-01.1, 01.6, 01.7: proponer lo mínimo desde la Wishlist y verlo en la lista. */
test('propone con título y categoría y la propuesta queda en la wishlist', async ({
  page,
  request,
}, testInfo) => {
  await page.goto('/login');
  await signInWithPastedLink(page, request, uniqueEmail('tomas', testInfo.project.name));
  await page.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(page, 'Tomás', 'Sol naciente');
  await page.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await page.getByLabel('Nombre del grupo').fill('Japón 2027');
  await page.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(page).toHaveURL(/\/g\/[^/]+\/home$/);

  await page.getByRole('link', { name: 'Wishlist' }).click();
  await expect(page.getByText('Propón el primer lugar')).toBeVisible();
  await page.getByRole('link', { name: 'Nueva propuesta' }).click();

  await page.getByLabel('¿Qué propones?').fill('Fushimi Inari al amanecer');
  await page.getByText('Templo o santuario', { exact: true }).click();
  await page.getByRole('button', { name: 'Proponer' }).first().click();

  await expect(page).toHaveURL(/\/wishlist$/);
  // Solo el primer nivel: dentro de cada propuesta hay otra lista (quién votó qué).
  const item = page.getByRole('list', { name: 'Propuestas' }).locator(':scope > li');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Fushimi Inari al amanecer');
  await expect(item).toContainText('Templo o santuario · Por definir');
  await expect(item).toContainText('Puntaje +1');

  // Sigue ahí al recargar (y llegó al servidor: la lista se lee de nuevo).
  await page.reload();
  await expect(page.getByRole('list', { name: 'Propuestas' })).toContainText(
    'Fushimi Inari al amanecer',
  );
});
