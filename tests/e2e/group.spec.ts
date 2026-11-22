import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail } from './helpers';

/** T-014 · ACC-01: crear el grupo del viaje y que la app abra en él la próxima vez. */
test('crea el grupo como organizador y la app vuelve a abrir en él', async ({
  page,
  request,
}, testInfo) => {
  await page.goto('/login');
  await signInWithPastedLink(page, request, uniqueEmail('olga', testInfo.project.name));

  await page.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(page, 'Olga', 'Olas');

  await page.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await expect(page.getByRole('heading', { name: 'Crea el grupo del viaje' })).toBeVisible();
  await expect(page.getByText('entra como organizador.')).toBeVisible();
  await page.getByLabel('Nombre del grupo').fill('Japón 2027');
  await page.getByRole('button', { name: 'Crear el grupo' }).click();

  await expect(page).toHaveURL(/\/g\/[^/]+\/home$/);
  const groupUrl = page.url();
  await expect(page.getByText('Creaste «Japón 2027»', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Código de invitación: [2-9A-HJKMNP-Z]{6}$/)).toBeVisible();

  // Recargar enseguida, sin esperar al servidor: lo escrito ya quedó en la caché del teléfono (design
  // §5.1). La PWA arranca en "/" y entra directo al grupo. Puede tardar unos segundos si la pestaña
  // anterior no soltó la caché compartida (Firestore multi-pestaña).
  await page.goto('/');
  await expect(page).toHaveURL(groupUrl, { timeout: 15_000 });
});
