/** Une clases de Tailwind ignorando valores falsos. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Objetivo táctil mínimo de 48 × 48 px (NFR-08). Todo control interactivo lo incluye;
 * `components.test.tsx` lo verifica y `index.css` lo refuerza con `--jq-control-h`.
 */
export const TOUCH_TARGET = 'min-h-12 min-w-12';
