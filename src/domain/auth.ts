/**
 * Reglas puras del login (T-012 · ACC-03.1, ADR-003). Sin SDK: el adaptador valida el enlace en sí
 * con `isSignInWithEmailLink`; aquí solo se limpia lo que escribe o pega la persona.
 */

/** Mensaje cuando el correo no tiene forma de correo. */
export const INVALID_EMAIL_MESSAGE = 'Escribe un correo válido, por ejemplo ana@gmail.com.';

/** Mensaje cuando lo pegado no contiene un enlace de inicio de sesión. */
export const INVALID_LINK_MESSAGE =
  'Eso no parece el enlace del correo. Cópialo completo desde el correo y pégalo aquí.';

/** Recorta espacios y pasa a minúsculas (los teclados del teléfono suelen poner mayúscula inicial). */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Validación deliberadamente simple: algo@algo.dominio, sin espacios. La verificación real la hace
 * el correo que llega; esto solo atrapa errores de tipeo evidentes antes de enviar.
 */
export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Saca el primer enlace http(s) de un texto pegado. En iPhone la PWA instalada no comparte almacenamiento
 * con Safari (ADR-003), así que la persona copia el enlace del correo y lo pega: a veces viene con texto
 * alrededor, comillas o un salto de línea. Devuelve null si no hay ningún enlace. Acepta http porque el
 * emulador de Auth genera enlaces http; quien decide si el enlace sirve es Firebase (`isEmailLink`).
 */
export function extractLink(pasted: string): string | null {
  const match = /https?:\/\/[^\s"'<>]+/.exec(pasted);
  if (!match) return null;
  // Signos de puntuación pegados al final de una frase no son parte del enlace.
  return match[0].replace(/[).,;:!?»]+$/, '');
}
