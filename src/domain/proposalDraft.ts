import { CITY_TBD } from './groups';

/**
 * Datos de una propuesta (T-019 · PLAN-01.1 a 01.3). Valida y normaliza lo que escribe la persona antes de
 * guardarlo; las reglas de Firestore repiten los mismos límites del lado del servidor.
 */

/** PLAN-01.2, en el orden en que se muestran. */
export const PROPOSAL_CATEGORIES = [
  'place',
  'temple',
  'food',
  'anime',
  'nature',
  'nightlife',
  'shopping',
  'experience',
  'lodging',
  'other',
] as const;

export type ProposalCategory = (typeof PROPOSAL_CATEGORIES)[number];

export const PROPOSAL_CATEGORY_LABEL: Readonly<Record<ProposalCategory, string>> = {
  place: 'Lugar y turismo',
  temple: 'Templo o santuario',
  food: 'Comida',
  anime: 'Anime y otaku',
  nature: 'Naturaleza',
  nightlife: 'Vida nocturna',
  shopping: 'Compras',
  experience: 'Experiencia',
  lodging: 'Alojamiento',
  other: 'Otro',
};

export const TITLE_MAX = 120;
export const NOTE_MAX = 1000;
export const LINK_MAX = 500;
export const CITY_ID_MAX = 40;
/** Tope de cordura para un costo estimado (¥100 millones). */
export const COST_MAX_JPY = 100_000_000;

/** Lo que llega del formulario (T-020). El costo ya viene convertido a yenes enteros (`toJpy`). */
export interface ProposalDraft {
  title: string;
  category: string;
  cityId?: string | null;
  costJpy?: number | null;
  link?: string | null;
  note?: string | null;
}

export interface ProposalFields {
  title: string;
  category: ProposalCategory;
  cityId: string;
  costJpy: number | null;
  link: string | null;
  note: string | null;
}

export type DraftField = keyof ProposalFields;
export type DraftResult =
  { ok: true; value: ProposalFields } | { ok: false; errors: Partial<Record<DraftField, string>> };

/** Valida todos los campos a la vez, para mostrar cada error junto a su campo. */
export function normalizeProposalDraft(draft: ProposalDraft): DraftResult {
  const errors: Partial<Record<DraftField, string>> = {};

  const title = draft.title.trim().replace(/\s+/g, ' ');
  if (!title) errors.title = 'Escribe un título, por ejemplo "Fushimi Inari al amanecer".';
  else if ([...title].length > TITLE_MAX) errors.title = `Usa máximo ${TITLE_MAX} caracteres.`;

  const category = PROPOSAL_CATEGORIES.find((c) => c === draft.category);
  if (!category) errors.category = 'Elige una categoría.';

  const cityId = draft.cityId?.trim() || CITY_TBD;
  if (cityId.length > CITY_ID_MAX) errors.cityId = 'Ciudad inválida.';

  const costJpy = draft.costJpy ?? null;
  if (costJpy !== null && (!Number.isInteger(costJpy) || costJpy < 0 || costJpy > COST_MAX_JPY)) {
    errors.costJpy = 'Escribe un costo válido en números, sin decimales.';
  }

  const link = emptyToNull(draft.link);
  if (link !== null && (link.length > LINK_MAX || !isHttpUrl(link))) {
    errors.link = 'Pega un link que empiece con https://';
  }

  const note = emptyToNull(draft.note);
  if (note !== null && [...note].length > NOTE_MAX)
    errors.note = `Usa máximo ${NOTE_MAX} caracteres.`;

  if (Object.keys(errors).length > 0 || !category) return { ok: false, errors };
  return { ok: true, value: { title, category, cityId, costJpy, link, note } };
}

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}
