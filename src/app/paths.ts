/** Rutas de la app (design §9). */

/** Secciones de la Etapa 1 (Capítulo 0). El orden de la barra inferior vive en features/shell/tabs.ts. */
export type Stage1Section = 'home' | 'wishlist' | 'itinerary' | 'decisions' | 'more';

export function groupPath(gid: string, section: Stage1Section): string {
  return `/g/${encodeURIComponent(gid)}/${section}`;
}
