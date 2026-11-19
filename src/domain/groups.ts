/**
 * Grupo y viaje (T-014 · ACC-01, S1, S2, S3). Funciones puras: validan lo que escribe la persona y
 * arman los documentos iniciales. El adaptador solo agrega ids y marcas de tiempo del servidor.
 */

/** Ciudades candidatas del itinerario de ejemplo (S3, Anexo A). El grupo las confirma en el tablero. */
export const CITIES = [
  { id: 'tokyo', label: 'Tokio' },
  { id: 'hakone', label: 'Hakone' },
  { id: 'kyoto', label: 'Kioto' },
  { id: 'nara', label: 'Nara' },
  { id: 'osaka', label: 'Osaka' },
  { id: 'hiroshima', label: 'Hiroshima y Miyajima' },
] as const;

export type CityId = (typeof CITIES)[number]['id'];

/** PLAN-01.3: una propuesta sin ciudad queda en "Por definir". */
export const CITY_TBD = 'tbd';
export const CITY_TBD_LABEL = 'Por definir';

export function cityLabel(cityId: string): string {
  if (cityId === CITY_TBD) return CITY_TBD_LABEL;
  return CITIES.find((c) => c.id === cityId)?.label ?? cityId;
}

/** D2 / S2: ~15 días, fechas por decidir en la app. */
export const DEFAULT_TRIP_DAYS = 15;
/** S1: máximo técnico de miembros por grupo. */
export const MAX_MEMBERS = 12;

export const GROUP_NAME_MAX = 40;
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };

/** Nombre del grupo: 1 a 40 caracteres, sin espacios sobrantes. */
export function validateGroupName(raw: string): Validation<string> {
  const value = collapseSpaces(raw);
  if (value.length === 0) return { ok: false, error: 'Escribe un nombre para el grupo.' };
  if ([...value].length > GROUP_NAME_MAX) {
    return { ok: false, error: `Usa máximo ${GROUP_NAME_MAX} caracteres.` };
  }
  return { ok: true, value };
}

/** Apodo (ACC-03.3): 2 a 20 caracteres. */
export function validateNickname(raw: string): Validation<string> {
  const value = collapseSpaces(raw);
  const length = [...value].length;
  if (length < NICKNAME_MIN)
    return { ok: false, error: `Usa al menos ${NICKNAME_MIN} caracteres.` };
  if (length > NICKNAME_MAX) return { ok: false, error: `Usa máximo ${NICKNAME_MAX} caracteres.` };
  return { ok: true, value };
}

export type MemberRole = 'owner' | 'member' | 'guest';

export interface TripConfig {
  durationDays: number;
  cityIds: string[];
  /** ISO `YYYY-MM-DD`; null hasta que el grupo decida las fechas (S2). */
  startDate: string | null;
  currency: 'JPY';
  /** Tasa manual de planeación (PRES-05.4); null = automática. */
  planningRate: { jpyToCop?: number; jpyToUsd?: number } | null;
}

export interface GroupSettings {
  /** Umbral de mayoría fijado por el organizador; null = mitad + 1 (PLAN-04.7). */
  majority: number | null;
  guestsEnabled: boolean;
}

/** Documento `groups/{gid}` sin las marcas de tiempo (las pone el servidor). */
export interface NewGroupDoc {
  name: string;
  inviteCode: string;
  memberCount: number;
  ownerIds: string[];
  settings: GroupSettings;
  trip: TripConfig;
}

/** Documento `groups/{gid}/members/{uid}` sin `joinedAt`. */
export interface NewMemberDoc {
  role: MemberRole;
  nickname: string;
  avatarId: string;
  status: 'active';
}

export interface NewGroupInput {
  name: string;
  creatorUid: string;
  nickname: string;
  avatarId: string;
  inviteCode: string;
}

/**
 * Documentos de un grupo nuevo (T-014): el grupo con el viaje por defecto, el creador como organizador
 * y la entrada de `inviteCodes`. Se escriben juntos en un batch.
 */
export function buildNewGroup(
  input: NewGroupInput,
): Validation<{ group: NewGroupDoc; owner: NewMemberDoc }> {
  const name = validateGroupName(input.name);
  if (!name.ok) return name;
  const nickname = validateNickname(input.nickname);
  if (!nickname.ok) return nickname;
  if (!input.creatorUid)
    return { ok: false, error: 'Necesitas iniciar sesión para crear el grupo.' };

  return {
    ok: true,
    value: {
      group: {
        name: name.value,
        inviteCode: input.inviteCode,
        memberCount: 1,
        ownerIds: [input.creatorUid],
        settings: { majority: null, guestsEnabled: false },
        trip: {
          durationDays: DEFAULT_TRIP_DAYS,
          cityIds: CITIES.map((c) => c.id),
          startDate: null,
          currency: 'JPY',
          planningRate: null,
        },
      },
      owner: {
        role: 'owner',
        nickname: nickname.value,
        avatarId: input.avatarId,
        status: 'active',
      },
    },
  };
}

/**
 * ACC-02.4: el mismo mensaje para un código que no existe, que fue regenerado o mal escrito, para no
 * revelar si un grupo existe.
 */
export const INVALID_CODE_MESSAGE = 'Código inválido o vencido.';
/** El servidor rechazó la unión: el código cambió mientras tanto o el grupo llegó a 12 (ACC-02.6). */
export const JOIN_REJECTED_MESSAGE =
  'No pudimos unirte al grupo. Pide al organizador un código nuevo; puede que el grupo esté lleno.';

/** Documento `members/{uid}` de quien se une con código (T-015): siempre como miembro, nunca organizador. */
export function buildJoinMember(input: {
  nickname: string;
  avatarId: string;
}): Validation<NewMemberDoc> {
  const nickname = validateNickname(input.nickname);
  if (!nickname.ok) return nickname;
  return {
    ok: true,
    value: { role: 'member', nickname: nickname.value, avatarId: input.avatarId, status: 'active' },
  };
}

function collapseSpaces(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}
