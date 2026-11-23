import { invitePath } from '@domain/inviteCode';

/** Textos y link de la invitación (T-016). */
export const COPY_FAILED_MESSAGE =
  'No se pudo copiar. Mantén presionado el link para copiarlo a mano.';
export const REGENERATE_FAILED_MESSAGE = 'No se pudo generar el código nuevo. Vuelve a intentarlo.';
export const MESSAGE_COPIED = 'Mensaje copiado: pégalo en WhatsApp';

/** Link absoluto de invitación para este origen (preview, producción o local). */
export function inviteUrl(code: string): string {
  return `${window.location.origin}${invitePath(code)}`;
}
