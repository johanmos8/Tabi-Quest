import { useId } from 'react';
import { AVATARS, type AvatarId } from '@domain/profile';
import { cn } from '../cn';
import { Avatar } from './Avatar';

export interface AvatarPickerProps {
  value: AvatarId | null;
  onChange: (id: AvatarId) => void;
  /** Mensaje de error bajo la grilla. */
  error?: string;
  legend?: string;
}

/**
 * Selector de avatar: un grupo de radios nativos (teclado y lectores de pantalla gratis) con el dibujo
 * como etiqueta. Cada opción mide ≥ 48 px.
 */
export function AvatarPicker({ value, onChange, error, legend = 'Avatar' }: AvatarPickerProps) {
  const name = useId();
  const errorId = `${name}-error`;
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="flex flex-col gap-2">
      <legend className="text-sm font-bold">{legend}</legend>
      <div className="grid grid-cols-4 gap-3">
        {AVATARS.map(({ id, label }) => (
          <label
            key={id}
            className={cn(
              'flex min-h-12 cursor-pointer flex-col items-center gap-1 rounded-card border-2 p-2 text-center text-xs',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
              value === id ? 'border-accent bg-surface' : 'border-transparent',
            )}
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <Avatar id={id} decorative />
            <span className={value === id ? 'font-bold' : 'text-muted'}>{label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
