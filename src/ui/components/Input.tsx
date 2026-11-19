import { useId, type InputHTMLAttributes, type Ref } from 'react';
import { cn, TOUCH_TARGET } from '../cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Ayuda bajo el campo. Termina en punto. */
  hint?: string;
  /** Mensaje de error: qué pasó y cómo arreglarlo. */
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Campo de texto con etiqueta visible, ayuda y error accesibles. */
export function Input({ label, hint, error, id, className, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-bold">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          TOUCH_TARGET,
          'rounded-control border bg-surface px-3 text-base text-text placeholder:text-muted',
          error ? 'border-danger' : 'border-border',
          className,
        )}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
