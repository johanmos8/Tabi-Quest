/**
 * Correo al que se envió el enlace, para completar el login sin volver a pedirlo (ADR-003). Vive en
 * `localStorage` de este navegador: en iPhone la PWA instalada y Safari no lo comparten, por eso la
 * pantalla vuelve a pedir el correo si falta. Todo en try/catch: en modo privado puede no existir.
 */
const KEY = 'jq.emailForSignIn';

export function readPendingEmail(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function savePendingEmail(email: string): void {
  try {
    localStorage.setItem(KEY, email);
  } catch {
    // Sin almacenamiento: al completar se vuelve a pedir el correo.
  }
}

export function clearPendingEmail(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada que borrar.
  }
}
