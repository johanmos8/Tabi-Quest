import type { SubscribeCallbacks, Unsubscribe } from './subscription';

/**
 * Sesión (T-012 · ACC-03, ADR-003). La UI solo conoce esta interfaz; si el spike de iPhone (T-006)
 * obliga al plan B (OTP), cambia la implementación y la pantalla de login, no el resto de la app.
 */
export interface SessionUser {
  uid: string;
  email: string | null;
  /** Nombre de la cuenta de Google, si lo hay. El apodo del grupo es otra cosa (T-013). */
  displayName: string | null;
}

export interface AuthRepository {
  /**
   * Emite el usuario actual (o null) apenas se conoce y en cada cambio. Si la persona vuelve de la
   * redirección de Google con un error, llega por `error`.
   */
  subscribe(callbacks: SubscribeCallbacks<SessionUser | null>): Unsubscribe;
  /** Sale de la app hacia Google y vuelve con la sesión iniciada (redirección, no popup: ADR-003). */
  signInWithGoogle(): Promise<void>;
  /** Envía el enlace mágico. `continueUrl` es adonde vuelve la persona al abrirlo. */
  sendEmailLink(email: string, continueUrl: string): Promise<void>;
  /** True si `url` es un enlace de inicio de sesión válido para este proyecto. */
  isEmailLink(url: string): Promise<boolean>;
  /** Completa el login con el enlace del correo; el correo debe ser el mismo al que se envió. */
  completeEmailLink(email: string, url: string): Promise<SessionUser>;
  /**
   * Cierra la sesión y borra la caché local de datos del teléfono (design §4.2). Después la capa de
   * datos queda inutilizable: la app debe recargarse.
   */
  signOut(): Promise<void>;
}
