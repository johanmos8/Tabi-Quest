import { isAvatarId, type ProfileFields } from '@domain/profile';
import { NICKNAME_MAX, NICKNAME_MIN } from '@domain/groups';
import type { SubscribeCallbacks, Unsubscribe, WriteResult } from './subscription';

/**
 * Perfil del jugador en `users/{uid}` (T-013 · ACC-03.3): lo que se elige en el Prólogo, más el grupo
 * al que la app entra al abrirse (T-014; design §3.2 `activeGroupId`).
 */
export interface Profile extends ProfileFields {
  activeGroupId: string | null;
}

export interface ProfileRepository {
  /** Emite null mientras la persona no haya pasado por el Prólogo. Solo el propio usuario lo lee. */
  subscribe(uid: string, callbacks: SubscribeCallbacks<Profile | null>): Unsubscribe;
  /**
   * Guarda apodo y avatar. Funciona sin red: `value` llega apenas queda en la caché local. Rechaza con
   * `invalid-argument` si los campos no pasan la validación del dominio.
   */
  save(
    uid: string,
    draft: { nickname: string; avatarId: string | null },
  ): Promise<WriteResult<ProfileFields>>;
  /**
   * Recuerda el grupo al que entrar al abrir la app (T-014, T-015). Las reglas exigen ser miembro de ese
   * grupo; se llama después de crear o unirse, así el miembro ya está escrito (mismo orden de escrituras).
   */
  setActiveGroup(uid: string, groupId: string): Promise<WriteResult<void>>;
}

/** Valida `users/{uid}`. Un documento incompleto cuenta como "sin perfil": se vuelve a pedir. */
export function parseProfile(data: unknown): Profile | null {
  if (typeof data !== 'object' || data === null) return null;
  const { nickname, avatarId, activeGroupId } = data as Record<string, unknown>;
  if (typeof nickname !== 'string') return null;
  const length = [...nickname].length;
  if (length < NICKNAME_MIN || length > NICKNAME_MAX || !isAvatarId(avatarId)) return null;
  return {
    nickname,
    avatarId,
    activeGroupId: typeof activeGroupId === 'string' && activeGroupId ? activeGroupId : null,
  };
}
