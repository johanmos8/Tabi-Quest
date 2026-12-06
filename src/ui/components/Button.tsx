import type { ButtonHTMLAttributes, Ref } from 'react';
import { cn, TOUCH_TARGET } from '../cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Ocupa todo el ancho disponible. */
  block?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'border-primary bg-primary text-on-primary',
  secondary: 'border-border bg-surface text-text',
  ghost: 'border-transparent bg-transparent text-text',
  danger: 'border-danger bg-surface text-danger',
};

/** Botón base. `type="button"` por defecto para que nunca envíe un formulario sin querer. */
export function Button({
  variant = 'primary',
  block = false,
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        TOUCH_TARGET,
        'inline-flex items-center justify-center gap-2 rounded-control border px-4 font-bold transition-[filter] active:brightness-95 disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        block && 'w-full',
        className,
      )}
      {...props}
    />
  );
}
