import type { HTMLAttributes } from 'react';
import { cn } from '../cn';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li';
  /** accent: resalta lo que pasa "ahora" (misión en curso, decisión por cerrar). */
  tone?: 'default' | 'accent';
}

/** Superficie de papel con borde fino (skin Tradicional). */
export function Card({ as: Tag = 'div', tone = 'default', className, ...props }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-card border bg-surface p-4 text-text',
        tone === 'accent' ? 'border-2 border-accent' : 'border-border',
        className,
      )}
      {...props}
    />
  );
}
