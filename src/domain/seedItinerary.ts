import { normalizeProposalDraft, type ProposalFields } from './proposalDraft';

/**
 * Itinerario de ejemplo como propuestas (T-026 · ITIN-08.1, 08.2, 08.4). El contenido vive en
 * `src/content/seed-itinerary.json`; aquí solo se decide qué crear, qué restaurar y qué quitar.
 */

/** Una actividad del Anexo A tal como está en el JSON. */
export interface SeedItem {
  id: string;
  /** Día sugerido (1 = Día 1). Lo usa el constructor de itinerario en M2 (ITIN-08.3). */
  day: number;
  cityId: string;
  category: string;
  title: string;
  costJpy: number | null;
  note: string | null;
}

/** ITIN-08.2: así se muestra el origen de estas propuestas. */
export const SEED_LABEL = 'Del itinerario de ejemplo';

/** Id fijo de la propuesta: cargar dos veces escribe los mismos documentos y nunca duplica. */
export function seedProposalId(itemId: string): string {
  return `seed-${itemId}`;
}

/** Lo que ya hay en el grupo con `source == 'seed'`. */
export interface ExistingSeed {
  id: string;
  deleted: boolean;
}

export interface SeedProposalToCreate {
  id: string;
  fields: ProposalFields;
  suggestedDay: number;
}

export interface SeedLoadPlan {
  create: SeedProposalToCreate[];
  /** Eliminadas antes con "quitar el ejemplo": se restauran en vez de crearse de nuevo. */
  restore: string[];
}

/**
 * Qué escribir para cargar el ejemplo (ITIN-08.2): crea lo que falta, restaura lo eliminado y no toca lo
 * que ya está. Lanza si un elemento del JSON no pasa la validación de propuestas (no debería: el test
 * del contenido lo garantiza).
 */
export function planSeedLoad(
  items: readonly SeedItem[],
  existing: readonly ExistingSeed[],
): SeedLoadPlan {
  const byId = new Map(existing.map((e) => [e.id, e]));
  const plan: SeedLoadPlan = { create: [], restore: [] };

  for (const item of items) {
    const id = seedProposalId(item.id);
    const found = byId.get(id);
    if (found) {
      if (found.deleted) plan.restore.push(id);
      continue;
    }
    const result = normalizeProposalDraft(item);
    if (!result.ok) {
      throw new Error(
        `El ejemplo tiene un elemento inválido (${item.id}): ${Object.values(result.errors).join(' ')}`,
      );
    }
    plan.create.push({ id, fields: result.value, suggestedDay: item.day });
  }
  return plan;
}

/** Ids a quitar con "eliminar el ejemplo" (ITIN-08.4): los que siguen visibles. */
export function planSeedRemoval(existing: readonly ExistingSeed[]): string[] {
  return existing.filter((e) => !e.deleted).map((e) => e.id);
}
