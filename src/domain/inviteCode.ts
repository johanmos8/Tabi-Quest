/**
 * Código de invitación del grupo (REQ-ACC-01.1).
 * 6 caracteres alfanuméricos sin símbolos ambiguos (0/O, 1/I/L) para dictarlo por WhatsApp sin errores.
 */
export const INVITE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const INVITE_CODE_LENGTH = 6;

/** Fuente de aleatoriedad inyectable para tests deterministas. Debe llenar el array con enteros 0..255. */
export type RandomBytes = (buffer: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>;

const cryptoRandomBytes: RandomBytes = (buffer) => globalThis.crypto.getRandomValues(buffer);

export function generateInviteCode(randomBytes: RandomBytes = cryptoRandomBytes): string {
  const n = INVITE_ALPHABET.length;
  // Rechazo por muestreo: descarta bytes >= limit para no sesgar hacia los primeros símbolos.
  const limit = 256 - (256 % n);
  let code = '';
  while (code.length < INVITE_CODE_LENGTH) {
    const bytes = randomBytes(new Uint8Array(INVITE_CODE_LENGTH * 2));
    for (const b of bytes) {
      if (b < limit && code.length < INVITE_CODE_LENGTH) code += INVITE_ALPHABET[b % n];
    }
  }
  return code;
}

/** Ruta del link de invitación (T-016 · ACC-02.1); `/join/:code` funciona sin sesión (T-015). */
export function invitePath(code: string): string {
  return `/join/${code}`;
}

/** Texto listo para WhatsApp: el link primero, y el código por si el link no abre. */
export function inviteShareText(groupName: string, url: string, code: string): string {
  return `¡Únete a «${groupName}» en Tabi Quest para planear el viaje a Japón! Abre el link: ${url} (o entra con el código ${code}).`;
}

/** Normaliza lo que la persona escribe: mayúsculas, sin espacios ni guiones. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export function isValidInviteCode(input: string): boolean {
  const code = normalizeInviteCode(input);
  if (code.length !== INVITE_CODE_LENGTH) return false;
  return [...code].every((ch) => INVITE_ALPHABET.includes(ch));
}
