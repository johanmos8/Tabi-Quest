import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail } from './helpers';

/**
 * T-012 · ACC-03.1, ACC-03.2 y T-013 · ACC-03.3: login por enlace mágico contra el emulador de Auth
 * (`pnpm e2e` lo levanta), con el camino de iPhone: pegar el enlace en la app.
 */
test('entra con el enlace pegado, crea su viajero, sigue con sesión al recargar y cierra sesión', async ({
  page,
  request,
}, testInfo) => {
  const email = uniqueEmail('ana', testInfo.project.name);

  // Una pantalla del grupo sin sesión manda al login.
  await page.goto('/g/demo/wishlist');
  await expect(page).toHaveURL(/\/login$/);
  await signInWithPastedLink(page, request, email);

  // T-013: la primera vez pasa por el Prólogo y después vuelve adonde iba.
  await expect(page).toHaveURL(/\/onboarding$/);
  await createTraveler(page, 'Ana viajera', 'Montaña');
  await expect(page).toHaveURL(/\/g\/demo\/wishlist$/);
  await expect(page.getByRole('heading', { name: 'Wishlist' })).toBeVisible();

  // ACC-03.2: la sesión sobrevive a recargar.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Wishlist' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText('Ana viajera')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Montaña' })).toBeVisible();

  // design §4.2: cerrar sesión vuelve a la portada sin sesión.
  // Cerrar sesión borra la caché y recarga la portada: esperar esa navegación antes de ir a otra.
  const reloaded = page.waitForEvent('framenavigated');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await reloaded;
  await page.waitForLoadState();
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible();
  await page.goto('/g/demo/home');
  await expect(page).toHaveURL(/\/login$/);
});
