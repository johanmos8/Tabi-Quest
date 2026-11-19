import type { ComponentType, SVGProps } from 'react';
import type { Stage1Section } from '@app/paths';
import { IconDecisions, IconHome, IconItinerary, IconMore, IconWishlist } from '@ui/icons';

export interface Tab {
  section: Stage1Section;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** Barra inferior de la Etapa 1 · Capítulo 0 (design §9), en orden. */
export const STAGE1_TABS: readonly Tab[] = [
  { section: 'home', label: 'Inicio', Icon: IconHome },
  { section: 'wishlist', label: 'Wishlist', Icon: IconWishlist },
  { section: 'itinerary', label: 'Itinerario', Icon: IconItinerary },
  { section: 'decisions', label: 'Decisiones', Icon: IconDecisions },
  { section: 'more', label: 'Más', Icon: IconMore },
];
