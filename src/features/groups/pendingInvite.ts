import { isValidInviteCode, normalizeInviteCode } from '@domain/inviteCode';

/**
 * Código del link de invitación abierto sin sesión (T-015 · ACC-02.2). El login por correo vuelve en
 * otra pestaña (o en Safari en vez de la PWA) y pierde el estado de navegación; con esto la portada
 * retoma la unión sin volver a pedir el código. Todo en try/catch: en modo privado puede no existir.
 */
const KEY = 'jq.pendingInvite';

export function readPendingInvite(): string | null {
  try {
    const code = localStorage.getItem(KEY);
    return code && isValidInviteCode(code) ? normalizeInviteCode(code) : null;
  } catch {
    return null;
  }
}

export function savePendingInvite(code: string): void {
  try {
    localStorage.setItem(KEY, normalizeInviteCode(code));
  } catch {
    // Sin almacenamiento: con el login en la misma pestaña igual se vuelve al link.
  }
}

export function clearPendingInvite(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada que borrar.
  }
}
