import type { SVGProps } from 'react';

/**
 * Iconos de trazo originales (SKIN-04): 24 × 24, heredan el color del texto.
 * Son decorativos: el texto visible del control es su nombre accesible.
 */
type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Inicio: un torii. */
export function IconHome(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3 5.5c3 .8 15 .8 18 0M4.5 9h15M7 6.5V20M17 6.5V20M12 6.5V9" />
    </Base>
  );
}

/** Wishlist: una idea. */
export function IconWishlist(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" />
    </Base>
  );
}

/** Itinerario: un calendario. */
export function IconItinerary(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 6.5h16V20H4zM4 10.5h16M8.5 4v4M15.5 4v4" />
    </Base>
  );
}

/** Decisiones: un sello sobre papel. */
export function IconDecisions(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9.5 4h5v5h-5zM12 9v3M6 12h12l1 4H5zM4 20h16" />
    </Base>
  );
}

/** Más: menú. */
export function IconMore(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Base>
  );
}

/** Compartir de iOS: cuadro con flecha hacia arriba. */
export function IconShare(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3v12M8 7l4-4 4 4M7 10H5v11h14V10h-2" />
    </Base>
  );
}

/** Añadir a pantalla de inicio: cuadro con +. */
export function IconAddSquare(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 4h16v16H4zM12 8v8M8 12h8" />
    </Base>
  );
}

/** Menú de Chrome: tres puntos verticales. */
export function IconDotsVertical(props: IconProps) {
  return (
    <Base strokeWidth={3} {...props}>
      <path d="M12 5h.01M12 12h.01M12 19h.01" />
    </Base>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <Base strokeWidth={2.2} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}
