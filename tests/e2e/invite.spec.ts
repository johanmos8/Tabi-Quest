import { expect, test } from '@playwright/test';
import { createTraveler, signInWithPastedLink, uniqueEmail, waitForServerDoc } from './helpers';

/**
 * T-016 · ACC-02.1, ACC-02.5: la organizadora ve la invitación en Más y regenera el código; el link
 * viejo deja de servir al instante y con el nuevo se entra. Ella ve llegar al nuevo miembro.
 */
test('regenerar el código invalida el link viejo y el nuevo sirve', async ({
  browser,
  page,
  request,
}, testInfo) => {
  // Dos personas, dos inicios de sesión: más tiempo que el límite de 30 s por prueba.
  test.slow();
  // Rosa sigue conectada mientras Sol entra: en otro navegador, como otro teléfono. Dos contextos del
  // mismo proceso de WebKit comparten las conexiones al emulador y la segunda sesión se queda sin red.
  const { baseURL } = testInfo.project.use;
  const rosaBrowser = await browser.browserType().launch();
  const organizer = await rosaBrowser.newContext(baseURL ? { baseURL } : {});
  const rosa = await organizer.newPage();
  await rosa.goto('/login');
  await signInWithPastedLink(rosa, request, uniqueEmail('rosa', testInfo.project.name));
  await rosa.getByRole('link', { name: 'Crea tu viajero' }).click();
  await createTraveler(rosa, 'Rosa', 'Luna creciente');
  await rosa.getByRole('link', { name: 'Crear el grupo del viaje' }).click();
  await rosa.getByLabel('Nombre del grupo').fill('Kioto o nada');
  await rosa.getByRole('button', { name: 'Crear el grupo' }).click();
  await expect(rosa).toHaveURL(/\/g\/[^/]+\/home$/);
  const groupPath = new URL(rosa.url()).pathname;

  // Más → la invitación con el código vigente.
  await rosa.goto(groupPath.replace(/home$/, 'more'));
  const card = rosa.getByRole('region', { name: 'Kioto o nada' });
  const oldCode = (await card.getByText(/^[2-9A-HJKMNP-Z]{6}$/).textContent())!;
  await waitForServerDoc(request, `inviteCodes/${oldCode}`);

  // En un navegador recién abierto la tarjeta puede volver a montarse mientras arranca (service worker,
  // primera conexión) y perder la confirmación: se reintentan los dos toques juntos.
  const toast = rosa.getByText(/^Código nuevo: [2-9A-HJKMNP-Z]{6}$/);
  await expect(async () => {
    await card.getByRole('button', { name: 'Generar código nuevo' }).click({ timeout: 3_000 });
    await card.getByRole('button', { name: 'Sí, generar uno nuevo' }).click({ timeout: 3_000 });
    await expect(toast).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  const newCode = (await toast.textContent())!.slice(-6);
  expect(newCode).not.toBe(oldCode);
  await expect(card.getByText(newCode, { exact: true })).toBeVisible();

  // Sol abre el link viejo: "Código inválido o vencido"; con el nuevo, entra.
  await page.goto(`/join/${oldCode}`);
  await signInWithPastedLink(page, request, uniqueEmail('sol', testInfo.project.name));
  await createTraveler(page, 'Sol', 'Estrella');
  await expect(page.getByRole('alert')).toHaveText('Código inválido o vencido.');
  await page.getByLabel('Código de invitación').fill(newCode);
  await page.getByRole('button', { name: 'Unirme al grupo' }).click();
  await expect(page).toHaveURL(new RegExp(`${groupPath}$`), { timeout: 15_000 });

  // Rosa ve llegar a Sol sin recargar.
  await expect(card.getByRole('list', { name: 'Miembros' }).getByText('Sol')).toBeVisible();
  await expect(card.getByText('2 viajeros · hasta 12')).toBeVisible();
  await rosaBrowser.close();
});
