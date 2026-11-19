import * as RadixSelect from '@radix-ui/react-select';
import { useId } from 'react';
import { cn, TOUCH_TARGET } from '../cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  hint?: string;
  /** Con `name`, Radix agrega un <select> oculto para formularios nativos. */
  name?: string;
  disabled?: boolean;
}

/** Selector accesible sobre Radix (teclado, lector de pantalla, táctil). */
export function Select({
  label,
  options,
  placeholder = 'Elige una opción',
  hint,
  ...rootProps
}: SelectProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;

  return (
    <div className="flex flex-col gap-1">
      <span id={labelId} className="text-sm font-bold">
        {label}
      </span>
      <RadixSelect.Root {...rootProps}>
        <RadixSelect.Trigger
          aria-labelledby={labelId}
          aria-describedby={hint ? hintId : undefined}
          className={cn(
            TOUCH_TARGET,
            'inline-flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 text-left text-text data-placeholder:text-muted',
          )}
        >
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon aria-hidden className="text-muted">
            ▾
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            className="z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-control border border-border bg-surface text-text shadow-lg"
          >
            <RadixSelect.Viewport className="p-1">
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={option.value}
                  className={cn(
                    TOUCH_TARGET,
                    'flex cursor-pointer items-center rounded-control px-3 outline-none data-highlighted:bg-surface-2 data-[state=checked]:font-bold',
                  )}
                >
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
