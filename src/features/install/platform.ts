/**
 * Plataforma para la guía de instalación (T-034 · NFR-01). Función pura sobre el user agent: se prueba
 * con UAs reales sin navegador. Solo decide qué pasos mostrar; nunca bloquea nada.
 */
export type InstallPlatform =
  /** Safari en iPhone o iPad: Compartir → Añadir a pantalla de inicio. */
  | 'ios-safari'
  /** Chrome, Firefox o Edge en iPhone/iPad (iOS 16.4+ también permite añadir desde Compartir). */
  | 'ios-other'
  /** Android: Chrome ofrece "Instalar app" (o el aviso nativo si llega `beforeinstallprompt`). */
  | 'android'
  /** Escritorio u otros: no se muestra la guía (la app es para el teléfono). */
  | 'other';

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = userAgent;
  // iPadOS 13+ se presenta como Mac; se distingue por la pantalla táctil.
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  if (isIos) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-other' : 'ios-safari';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

/** ¿La app ya corre instalada (desde la pantalla de inicio)? */
export function isStandaloneDisplay(
  matchMedia: ((query: string) => { matches: boolean }) | undefined,
  navigatorStandalone: boolean | undefined,
): boolean {
  if (navigatorStandalone === true) return true; // iOS
  return matchMedia?.('(display-mode: standalone)').matches ?? false;
}
