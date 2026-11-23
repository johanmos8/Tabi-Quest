import { useId } from 'react';
import { cn, TOUCH_TARGET } from '../cn';

export interface ChipOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ChipGroupProps {
  /** Pregunta del grupo; se lee como `legend`. */
  legend: string;
  name: string;
  options: readonly ChipOption[];
  value: string | null;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  className?: string;
}

/**
 * Elegir una opción con un toque (T-020): radios nativos con forma de chip, así el teclado, el lector
 * de pantalla y los formularios funcionan sin trucos. Cada chip mide al menos 48 px de alto.
 */
export function ChipGroup({
  legend,
  name,
  options,
  value,
  onChange,
  hint,
  error,
  className,
}: ChipGroupProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <fieldset
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      className={cn('flex flex-col gap-2', className)}
    >
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              TOUCH_TARGET,
              'inline-flex cursor-pointer items-center rounded-full border px-4 text-sm font-bold',
              'has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
              'has-disabled:cursor-not-allowed has-disabled:opacity-60',
              error ? 'border-danger' : 'border-border bg-surface text-text',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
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
    </fieldset>
  );
}
