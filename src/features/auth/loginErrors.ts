import { DataError } from '@data/index';
import { INVALID_EMAIL_MESSAGE } from '@domain/auth';

export type LoginAction = 'google' | 'send' | 'complete';

/** Mensaje en español según qué se intentaba y qué falló (design §5.1: qué pasó y cómo seguir). */
export function loginErrorMessage(action: LoginAction, error: unknown): string {
  const code = error instanceof DataError ? error.code : 'unknown';
  if (code === 'unavailable') return 'Sin conexión. Conéctate a internet y vuelve a intentarlo.';
  if (code === 'resource-exhausted')
    return 'Hubo demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.';
  if (code === 'permission-denied')
    return 'Esta forma de entrar no está disponible ahora. Prueba con la otra opción.';
  if (action === 'send' && code === 'invalid-argument') return INVALID_EMAIL_MESSAGE;
  if (action === 'complete' && code === 'invalid-argument')
    return 'El enlace venció, ya se usó o es de otro correo. Pide uno nuevo.';
  if (action === 'google') return 'No se pudo entrar con Google. Vuelve a intentarlo.';
  if (action === 'send') return 'No se pudo enviar el enlace. Vuelve a intentarlo.';
  return 'No se pudo entrar con ese enlace. Pide uno nuevo.';
}
