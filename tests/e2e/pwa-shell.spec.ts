import { expect, test } from '@playwright/test';

/** T-005: la app es instalable y su shell abre sin conexión después de la primera visita (OFF-01.1). */

test('expone un manifest instalable en español', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();

  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ lang: 'es', display: 'standalone', start_url: '/' });
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
});

test('abre sin conexión tras la primera visita', async ({ page, context, browserName }) => {
  // WebKit de Playwright no simula offline con service workers de forma fiable;
  // en iPhone esto se verifica a mano (checklist de cada hito).
  test.skip(browserName === 'webkit', 'Offline + SW se prueba manualmente en iPhone');

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Tabi Quest' })).toBeVisible();

  // Espera a que el service worker controle la página.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), {
      timeout: 15_000,
    })
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Tabi Quest' })).toBeVisible();
  await expect(page.getByText(/Sin conexión/)).toBeVisible();

  // Una ruta profunda también abre offline (fallback de navegación de la SPA). Sin sesión, la app
  // resuelve sin red que no hay usuario y muestra el login (T-012): prueba que el chunk de Firebase
  // también quedó en la caché del service worker.
  await page.goto('/g/demo/wishlist');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
});
