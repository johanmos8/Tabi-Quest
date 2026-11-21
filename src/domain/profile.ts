import { validateNickname, type Validation } from './groups';

/**
 * Perfil del jugador (T-013 · ACC-03.3, SKIN-04): apodo y avatar, en `users/{uid}`.
 *
 * Los 12 avatares son originales de la app: figuras geométricas y motivos tradicionales japoneses de
 * dominio público (olas seigaiha, hoja de cáñamo asanoha, caparazón kikkō…), dibujados con los colores
 * de los tokens. Ninguno representa un personaje. El dibujo vive en `src/ui/avatars`; aquí solo los ids,
 * que las reglas de Firestore repiten (un test verifica que coincidan).
 */
export const AVATARS = [
  { id: 'sol', label: 'Sol naciente' },
  { id: 'luna', label: 'Luna creciente' },
  { id: 'nami', label: 'Olas' },
  { id: 'yama', label: 'Montaña' },
  { id: 'sakura', label: 'Flor de cerezo' },
  { id: 'asanoha', label: 'Hoja de cáñamo' },
  { id: 'kikko', label: 'Caparazón de tortuga' },
  { id: 'shippo', label: 'Siete tesoros' },
  { id: 'uroko', label: 'Escamas' },
  { id: 'ichimatsu', label: 'Damero' },
  { id: 'inazuma', label: 'Relámpago' },
  { id: 'hoshi', label: 'Estrella' },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export const AVATAR_IDS: readonly AvatarId[] = AVATARS.map((a) => a.id);

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && (AVATAR_IDS as readonly string[]).includes(value);
}

const AVATAR_LABELS = Object.fromEntries(AVATARS.map((a) => [a.id, a.label])) as Record<
  AvatarId,
  string
>;

export function avatarLabel(id: AvatarId): string {
  return AVATAR_LABELS[id];
}

export const CHOOSE_AVATAR_MESSAGE = 'Elige un avatar.';

export interface ProfileDraft {
  nickname: string;
  avatarId: string | null;
}

export interface ProfileFields {
  nickname: string;
  avatarId: AvatarId;
}

export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>;

/** Valida el formulario del Prólogo y devuelve los campos limpios o un error por campo. */
export function validateProfile(
  draft: ProfileDraft,
): { ok: true; value: ProfileFields } | { ok: false; errors: ProfileErrors } {
  const nickname: Validation<string> = validateNickname(draft.nickname);
  const errors: ProfileErrors = {};
  if (!nickname.ok) errors.nickname = nickname.error;
  if (!isAvatarId(draft.avatarId)) errors.avatarId = CHOOSE_AVATAR_MESSAGE;
  if (!nickname.ok || !isAvatarId(draft.avatarId)) return { ok: false, errors };
  return { ok: true, value: { nickname: nickname.value, avatarId: draft.avatarId } };
}

/**
 * Apodo sugerido a partir de la cuenta: el primer nombre de Google o la parte del correo antes de la @,
 * recortado al máximo permitido. La persona lo puede cambiar; es solo para no empezar en blanco.
 */
export function suggestNickname(displayName: string | null, email: string | null): string {
  const fromName = displayName?.trim().split(/\s+/)[0] ?? '';
  const fromEmail =
    email
      ?.split('@')[0]
      ?.replace(/[._+-]+/g, ' ')
      .trim()
      .split(' ')[0] ?? '';
  const raw = fromName || fromEmail;
  if (!raw) return '';
  const capitalized = raw.charAt(0).toUpperCase() + raw.slice(1);
  return [...capitalized].slice(0, 20).join('');
}
