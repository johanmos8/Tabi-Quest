/**
 * Rutas de la app (design §9). Los grupos reales llegan en T-014; mientras tanto la navegación
 * se puede recorrer con un grupo de ejemplo.
 */
export const PREVIEW_GROUP_ID = 'vista-previa';

/** Secciones de la Etapa 1 (Capítulo 0). El orden de la barra inferior vive en features/shell/tabs.ts. */
export type Stage1Section = 'home' | 'wishlist' | 'itinerary' | 'decisions' | 'more';

export function groupPath(gid: string, section: Stage1Section): string {
  return `/g/${encodeURIComponent(gid)}/${section}`;
}
