import { cn } from '../cn';

export interface HankoProps {
  /** Carácter del sello. 済 ("hecho") por defecto. */
  char?: string;
  size?: 'sm' | 'md' | 'lg';
  /** accent: completado o aprobado · solid: en curso · muted: pendiente o bloqueado. */
  tone?: 'accent' | 'solid' | 'muted';
  /** Texto para lectores de pantalla. Sin label, el sello es decorativo. */
  label?: string;
  className?: string;
}

const sizes = {
  sm: 'size-8 text-sm',
  md: 'size-10 text-lg',
  lg: 'size-16 text-3xl',
} as const;

const tones = {
  accent: 'border-accent text-accent rotate-(--jq-hanko-rotate)',
  solid: 'border-accent bg-accent text-surface',
  muted: 'border-dashed border-border text-muted',
} as const;

/** Sello rojo (hanko) de la skin Tradicional: marca lo completado y aprobado (REQ-SKIN-06.1). */
export function Hanko({ char = '済', size = 'md', tone = 'accent', label, className }: HankoProps) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-control border-2 font-display leading-none font-bold',
        sizes[size],
        tones[tone],
        className,
      )}
    >
      {char}
    </span>
  );
}
